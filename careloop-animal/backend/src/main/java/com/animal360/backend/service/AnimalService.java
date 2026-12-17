
package com.animal360.backend.service;

import jakarta.persistence.EntityManager;
import com.animal360.backend.entity.Animal;
import com.animal360.backend.repository.AnimalRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service

public class AnimalService {

    private final AnimalRepository animalRepository;
    private final EntityManager entityManager;
    
    public AnimalService(AnimalRepository animalRepository,EntityManager entityManager) 
    {
        this.animalRepository = animalRepository;
        this.entityManager = entityManager;
    }

    public List<Animal> getAllAnimals() {
        return animalRepository.findAll();
    }

    public List<Animal> getAnimalsByOwner(Long ownerId) {
        return animalRepository.findByOwnerId(ownerId);
    }

    public List<Animal> getAnimalsBySpecies(Long speciesId) {
        return animalRepository.findBySpeciesId(speciesId);
    }
    public Animal getAnimalById(Long animalId) {
    return animalRepository.findById(animalId)
            .orElseThrow(() ->
                new RuntimeException("Animal not found with ID: " + animalId)
            );
    }
    public Animal updateAnimal(Long animalId, Animal updatedAnimal) {

    Animal existingAnimal = getAnimalById(animalId);

    existingAnimal.setAnimalName(updatedAnimal.getAnimalName());
    existingAnimal.setBreed(updatedAnimal.getBreed());
    existingAnimal.setDateOfBirth(updatedAnimal.getDateOfBirth());
    existingAnimal.setGender(updatedAnimal.getGender());

    return animalRepository.save(existingAnimal);
    }
    public void deleteAnimal(Long animalId) {
    Animal existingAnimal = getAnimalById(animalId);
    animalRepository.delete(existingAnimal);
    }
    @Transactional
    public Animal saveAnimal(Animal animal) {
        Animal savedAnimal = animalRepository.saveAndFlush(animal);
        entityManager.refresh(savedAnimal);
        return savedAnimal;
    }
    
}
