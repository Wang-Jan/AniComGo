package com.anicomgo.service.impl;

import com.anicomgo.common.config.UploadProperties;
import com.anicomgo.common.exception.BusinessException;
import com.anicomgo.common.result.ResultCode;
import com.anicomgo.service.FileStorageService;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

@Service
public class FileStorageServiceImpl implements FileStorageService {

    private static final DateTimeFormatter YEAR_FORMATTER = DateTimeFormatter.ofPattern("yyyy");
    private static final int HEADER_LENGTH = 12;

    private final UploadProperties uploadProperties;

    public FileStorageServiceImpl(UploadProperties uploadProperties) {
        this.uploadProperties = uploadProperties;
    }

    @Override
    public String storeFile(MultipartFile file, String type) {
        List<String> messages = List.of(
                "文件不能为空",
                "文件过大",
                "文件缺少扩展名",
                "文件扩展名不受支持",
                "文件类型或内容不受支持",
                "文件存储路径不合法",
                "文件保存失败"
        );
        String normalizedType = normalizeType(type);
        validateFile(file, messages);

        String extension = extractExtension(file.getOriginalFilename(), messages.get(2));
        String fileName = UUID.randomUUID() + "." + extension;
        String relativePath = normalizedType + "/" + LocalDate.now().format(YEAR_FORMATTER) + "/" + fileName;

        Path storageRoot = Paths.get(uploadProperties.getSavePath()).toAbsolutePath().normalize();
        Path targetFile = storageRoot.resolve(relativePath).normalize();
        if (!targetFile.startsWith(storageRoot)) {
            throw new BusinessException(ResultCode.BAD_REQUEST, messages.get(5));
        }

        try {
            Files.createDirectories(targetFile.getParent());
            Files.copy(file.getInputStream(), targetFile, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new BusinessException(ResultCode.ERROR, messages.get(6));
        }

        return buildFinalUrl(relativePath);
    }

    private void validateFile(MultipartFile file, List<String> messages) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(ResultCode.BAD_REQUEST, messages.get(0));
        }
        if (file.getSize() > uploadProperties.getMaxSizeBytes()) {
            throw new BusinessException(ResultCode.BAD_REQUEST, messages.get(1));
        }

        String extension = extractExtension(file.getOriginalFilename(), messages.get(2));
        Set<String> allowedExtensions = uploadProperties.getAllowedExtensions().stream()
                .map(value -> value.toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
        if (!allowedExtensions.contains(extension)) {
            throw new BusinessException(ResultCode.BAD_REQUEST, messages.get(3));
        }

        String contentType = file.getContentType();
        Set<String> allowedContentTypes = uploadProperties.getAllowedContentTypes().stream()
                .map(value -> value.toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
        if (!StringUtils.hasText(contentType) || !allowedContentTypes.contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new BusinessException(ResultCode.BAD_REQUEST, messages.get(4));
        }

        DetectedImage detectedImage = detectImage(file, messages.get(4));
        if (!detectedImage.contentType().equals(contentType.toLowerCase(Locale.ROOT))) {
            throw new BusinessException(ResultCode.BAD_REQUEST, messages.get(4));
        }
        boolean extensionMatches = detectedImage.contentType().equals("image/jpeg")
                ? extension.equals("jpg") || extension.equals("jpeg")
                : extension.equals(detectedImage.extension());
        if (!extensionMatches) {
            throw new BusinessException(ResultCode.BAD_REQUEST, messages.get(4));
        }
    }

    private DetectedImage detectImage(MultipartFile file, String errorMessage) {
        byte[] header;
        try (InputStream inputStream = file.getInputStream()) {
            header = inputStream.readNBytes(HEADER_LENGTH);
        } catch (IOException e) {
            throw new BusinessException(ResultCode.BAD_REQUEST, errorMessage);
        }

        if (header.length >= 3
                && (header[0] & 0xFF) == 0xFF
                && (header[1] & 0xFF) == 0xD8
                && (header[2] & 0xFF) == 0xFF) {
            return new DetectedImage("jpg", "image/jpeg");
        }
        if (header.length >= 8
                && (header[0] & 0xFF) == 0x89
                && header[1] == 0x50
                && header[2] == 0x4E
                && header[3] == 0x47
                && header[4] == 0x0D
                && header[5] == 0x0A
                && header[6] == 0x1A
                && header[7] == 0x0A) {
            return new DetectedImage("png", "image/png");
        }
        if (header.length >= 12
                && header[0] == 'R'
                && header[1] == 'I'
                && header[2] == 'F'
                && header[3] == 'F'
                && header[8] == 'W'
                && header[9] == 'E'
                && header[10] == 'B'
                && header[11] == 'P') {
            return new DetectedImage("webp", "image/webp");
        }
        throw new BusinessException(ResultCode.BAD_REQUEST, errorMessage);
    }

    private String normalizeType(String type) {
        String normalizedType = StringUtils.hasText(type) ? type.trim().toLowerCase(Locale.ROOT) : "common";
        Set<String> allowedTypes = uploadProperties.getAllowedTypes().stream()
                .map(value -> value.toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
        if (!allowedTypes.contains(normalizedType)) {
            throw new BusinessException(ResultCode.BAD_REQUEST, "文件类型参数不合法");
        }
        return normalizedType;
    }

    private String extractExtension(String originalFilename, String missingExtensionMessage) {
        if (!StringUtils.hasText(originalFilename) || !originalFilename.contains(".")) {
            throw new BusinessException(ResultCode.BAD_REQUEST, missingExtensionMessage);
        }
        String extension = originalFilename.substring(originalFilename.lastIndexOf('.') + 1)
                .trim()
                .toLowerCase(Locale.ROOT);
        if (!StringUtils.hasText(extension)) {
            throw new BusinessException(ResultCode.BAD_REQUEST, missingExtensionMessage);
        }
        return extension;
    }

    private String buildFinalUrl(String relativePath) {
        String normalizedBaseUrl = uploadProperties.getBaseUrl().trim();
        if (!normalizedBaseUrl.startsWith("/") && !normalizedBaseUrl.matches("^https?://.*")) {
            normalizedBaseUrl = "/" + normalizedBaseUrl;
        }
        if (!normalizedBaseUrl.endsWith("/")) {
            normalizedBaseUrl += "/";
        }
        return normalizedBaseUrl + relativePath.replace("\\", "/");
    }

    private record DetectedImage(String extension, String contentType) {
    }
}
