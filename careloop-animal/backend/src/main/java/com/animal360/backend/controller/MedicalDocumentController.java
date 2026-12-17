
package com.animal360.backend.controller;

import com.animal360.backend.entity.Animal;
import com.animal360.backend.entity.MedicalDocument;
import com.animal360.backend.entity.User;
import com.animal360.backend.service.AnimalService;
import com.animal360.backend.service.CurrentUserService;
import com.animal360.backend.service.MedicalDocumentService;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/medical-documents")
public class MedicalDocumentController {

    private final MedicalDocumentService documentService;
    private final AnimalService animalService;
    private final CurrentUserService currentUserService;

    @Value("${animal360.upload-dir:uploads/medical-documents}")
    private String uploadDirectory;

    private static final long MAX_FILE_SIZE = 10 * 1024 * 1024;

    private static final Set<String> ALLOWED_TYPES = Set.of(
            "application/pdf",
            "image/jpeg",
            "image/png"
    );

    public MedicalDocumentController(
            MedicalDocumentService documentService,
            AnimalService animalService,
            CurrentUserService currentUserService) {
        this.documentService = documentService;
        this.animalService = animalService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/animal/{animalId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<MedicalDocument> getDocumentsByAnimal(
            @PathVariable Long animalId) {

        checkAnimalAccess(animalId);

        return documentService.getDocumentsByAnimal(animalId);
    }

    @GetMapping("/{documentId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public MedicalDocument getDocumentById(
            @PathVariable Long documentId) {

        MedicalDocument document =
                documentService.getDocumentById(documentId);

        checkAnimalAccess(document.getAnimalId());

        return document;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public ResponseEntity<?> uploadDocument(
            @RequestParam Long animalId,
            @RequestParam String documentName,
            @RequestParam(required = false) String documentType,
            @RequestParam MultipartFile file) {

        checkAnimalAccess(animalId);

        if (file.isEmpty()) {
            return ResponseEntity.badRequest().body("Please select a file.");
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            return ResponseEntity.badRequest()
                    .body("File size must not exceed 10 MB.");
        }

        String contentType = file.getContentType();

        if (contentType == null || !ALLOWED_TYPES.contains(contentType)) {
            return ResponseEntity.badRequest()
                    .body("Only PDF, JPG and PNG files are allowed.");
        }

        String originalName = file.getOriginalFilename();

        if (originalName == null ||
                !(originalName.toLowerCase().endsWith(".pdf")
                || originalName.toLowerCase().endsWith(".jpg")
                || originalName.toLowerCase().endsWith(".jpeg")
                || originalName.toLowerCase().endsWith(".png"))) {
            return ResponseEntity.badRequest()
                    .body("Invalid file extension.");
        }

        String storedFileName = UUID.randomUUID().toString();

        if (contentType.equals("application/pdf")) {
            storedFileName += ".pdf";
        } else if (contentType.equals("image/png")) {
            storedFileName += ".png";
        } else {
            storedFileName += ".jpg";
        }

        Path uploadPath = Paths.get(uploadDirectory)
                .toAbsolutePath().normalize();

        try {
            Files.createDirectories(uploadPath);

            Path destination = uploadPath.resolve(storedFileName).normalize();

            if (!destination.startsWith(uploadPath)) {
                return ResponseEntity.badRequest().body("Invalid file path.");
            }

            Files.copy(file.getInputStream(), destination,
                    StandardCopyOption.REPLACE_EXISTING);

            MedicalDocument document = new MedicalDocument();
            document.setAnimalId(animalId);
            document.setDocumentName(documentName.trim());
            document.setDocumentType(documentType);
            document.setFileUrl(storedFileName);
            document.setVerificationStatus("PENDING");

            MedicalDocument savedDocument =
                    documentService.saveDocument(document);

            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(savedDocument);

        } catch (IOException exception) {
            return ResponseEntity.internalServerError()
                    .body("Unable to store the uploaded document.");
        }
    }

@GetMapping("/{documentId}/preview")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
public ResponseEntity<Resource> previewDocument(
        @PathVariable Long documentId) throws IOException {

    MedicalDocument document =
            documentService.getDocumentById(documentId);

    // Check animal ownership before accessing the file
    checkAnimalAccess(document.getAnimalId());

    Path uploadPath = Paths.get(uploadDirectory)
            .toAbsolutePath().normalize();

    Path filePath = uploadPath.resolve(document.getFileUrl())
            .normalize();

    if (!filePath.startsWith(uploadPath)
            || !Files.exists(filePath)
            || !Files.isRegularFile(filePath)) {
        return ResponseEntity.notFound().build();
    }

    Resource resource = new UrlResource(filePath.toUri());

    String lowerPath = filePath.toString().toLowerCase();

    String contentType;

    if (lowerPath.endsWith(".pdf")) {
        contentType = "application/pdf";
    } else if (lowerPath.endsWith(".png")) {
        contentType = "image/png";
    } else if (lowerPath.endsWith(".jpg")
            || lowerPath.endsWith(".jpeg")) {
        contentType = "image/jpeg";
    } else {
        return ResponseEntity.badRequest().build();
    }

    return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(contentType))
            .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
            .header("X-Content-Type-Options", "nosniff")
            .body(resource);
}

public ResponseEntity<Resource> downloadDocument(
        @PathVariable Long documentId) throws IOException {

    MedicalDocument document =
            documentService.getDocumentById(documentId);

    // Verify ownership before accessing the file
    checkAnimalAccess(document.getAnimalId());

    Path uploadPath = Paths.get(uploadDirectory)
            .toAbsolutePath().normalize();

    Path filePath = uploadPath.resolve(document.getFileUrl())
            .normalize();

    if (!filePath.startsWith(uploadPath) ||
            !Files.exists(filePath) ||
            !Files.isRegularFile(filePath)) {
        return ResponseEntity.notFound().build();
    }

    Resource resource = new UrlResource(filePath.toUri());

    String fileName = document.getDocumentName();

    String contentType = filePath.toString().toLowerCase().endsWith(".pdf")
            ? "application/pdf"
            : filePath.toString().toLowerCase().endsWith(".png")
                ? "image/png"
                : "image/jpeg";

    return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(contentType))
            .header(
                    HttpHeaders.CONTENT_DISPOSITION,
                    "attachment; filename=\"" + fileName.replace("\"", "") + "\""
            )
            .body(resource);
}

    private void checkAnimalAccess(Long animalId) {

        User currentUser = currentUserService.getCurrentUser();
        Animal animal = animalService.getAnimalById(animalId);

        if ("OWNER".equals(currentUser.getRole()) &&
                !currentUser.getUserId().equals(animal.getOwnerId())) {

            throw new AccessDeniedException(
                    "You cannot access another owner's documents");
        }
    }
}
