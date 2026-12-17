
package com.animal360.backend.controller;

import com.animal360.backend.entity.Animal;
import com.animal360.backend.service.AnimalService;
import org.springframework.web.bind.annotation.*;
import com.animal360.backend.dto.AnimalRequest;
import jakarta.validation.Valid;
import java.util.List;
import com.animal360.backend.service.CurrentUserService;
import com.animal360.backend.entity.User;
import org.springframework.security.access.prepost.PreAuthorize;

@RestController
@RequestMapping("/api/animals")
public class AnimalController {

    private final AnimalService animalService;
    private final CurrentUserService currentUserService;

    public AnimalController(
        AnimalService animalService,
        CurrentUserService currentUserService) {

    this.animalService = animalService;
    this.currentUserService = currentUserService;
    }
    

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public List<Animal> getAllAnimals() {

    User currentUser = currentUserService.getCurrentUser();

    if ("ADMIN".equals(currentUser.getRole())) {
        return animalService.getAllAnimals();
    }

    return animalService.getAnimalsByOwner(currentUser.getUserId());
    }
    @GetMapping("/owner/{ownerId}")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
public List<Animal> getAnimalsByOwner(@PathVariable Long ownerId) {

    User currentUser = currentUserService.getCurrentUser();

    if ("OWNER".equals(currentUser.getRole())
            && !currentUser.getUserId().equals(ownerId)) {

        throw new org.springframework.security.access.AccessDeniedException(
                "You cannot access another owner's animals"
        );
    }

    return animalService.getAnimalsByOwner(ownerId);
}

    @GetMapping("/{animalId}")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
    public Animal getAnimalById(@PathVariable Long animalId) {

    User currentUser = currentUserService.getCurrentUser();

    Animal animal = animalService.getAnimalById(animalId);

    if ("OWNER".equals(currentUser.getRole())
            && !currentUser.getUserId().equals(animal.getOwnerId())) {

        throw new org.springframework.security.access.AccessDeniedException(
                "You cannot access another owner's animal"
        );
    }

    return animal;
    }
    @PutMapping("/{animalId}")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
public Animal updateAnimal(
        @PathVariable Long animalId,
        @Valid @RequestBody AnimalRequest request) {

    User currentUser = currentUserService.getCurrentUser();

    Animal existingAnimal = animalService.getAnimalById(animalId);

    if ("OWNER".equals(currentUser.getRole())
            && !currentUser.getUserId().equals(existingAnimal.getOwnerId())) {
        throw new org.springframework.security.access.AccessDeniedException(
                "You cannot update another owner's animal"
        );
    }

    Animal updatedAnimal = new Animal();
    updatedAnimal.setAnimalName(request.getAnimalName());
    updatedAnimal.setBreed(request.getBreed());
    updatedAnimal.setDateOfBirth(request.getDateOfBirth());
    updatedAnimal.setGender(request.getGender());

    return animalService.updateAnimal(animalId, updatedAnimal);
}
   @DeleteMapping("/{animalId}")
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
public String deleteAnimal(@PathVariable Long animalId) {

    User currentUser = currentUserService.getCurrentUser();

    Animal animal = animalService.getAnimalById(animalId);

    if ("OWNER".equals(currentUser.getRole())
            && !currentUser.getUserId().equals(animal.getOwnerId())) {
        throw new org.springframework.security.access.AccessDeniedException(
                "You cannot delete another owner's animal"
        );
    }

    animalService.deleteAnimal(animalId);

    return "Animal deleted successfully with ID: " + animalId;
}

    @GetMapping("/species/{speciesId}")
@PreAuthorize("hasRole('ADMIN')")
public List<Animal> getAnimalsBySpecies(@PathVariable Long speciesId) {
    return animalService.getAnimalsBySpecies(speciesId);
}
    @PostMapping
@PreAuthorize("hasAnyRole('OWNER', 'ADMIN')")
public Animal createAnimal(@Valid @RequestBody AnimalRequest request) {

    User currentUser = currentUserService.getCurrentUser();

    Animal animal = new Animal();

    if ("ADMIN".equals(currentUser.getRole())) {
        animal.setOwnerId(request.getOwnerId());
    } else {
        animal.setOwnerId(currentUser.getUserId());
    }

    animal.setSpeciesId(request.getSpeciesId());
    animal.setAnimalName(request.getAnimalName());
    animal.setBreed(request.getBreed());
    animal.setDateOfBirth(request.getDateOfBirth());
    animal.setGender(request.getGender());

    return animalService.saveAnimal(animal);
}
}