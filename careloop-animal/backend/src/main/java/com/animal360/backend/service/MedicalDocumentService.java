
package com.animal360.backend.service;

import com.animal360.backend.entity.MedicalDocument;
import com.animal360.backend.repository.MedicalDocumentRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class MedicalDocumentService {

    private final MedicalDocumentRepository repository;

    public MedicalDocumentService(
            MedicalDocumentRepository repository) {
        this.repository = repository;
    }

    public List<MedicalDocument> getDocumentsByAnimal(Long animalId) {
        return repository.findByAnimalId(animalId);
    }

    public MedicalDocument getDocumentById(Long documentId) {
    return repository.findById(documentId)
            .orElseThrow(() -> new RuntimeException(
                    "Medical document not found: " + documentId));
    }

    public MedicalDocument saveDocument(MedicalDocument document) {
        return repository.save(document);
    }

    public void deleteDocument(Long documentId) {
        repository.deleteById(documentId);
    }
}
