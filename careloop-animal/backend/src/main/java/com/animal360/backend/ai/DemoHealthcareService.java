package com.animal360.backend.ai;

import org.springframework.stereotype.Service;
import java.util.Locale;

@Service
public class DemoHealthcareService {

    public String getReply(String message) {

        if (message == null || message.isBlank()) {
            return "Please describe your pet's species, age and health concern.";
        }

        String question = message.toLowerCase(Locale.ROOT).trim();

        // Emergency concerns must take priority.
        if (containsAny(question,
                "difficulty breathing", "can't breathe",
                "cannot breathe", "not breathing",
                "struggling to breathe", "seizure",
                "collapse", "unconscious", "poison",
                "severe bleeding", "choking",
                "unable to urinate", "heatstroke")) {

            return "EMERGENCY WARNING\n\n"
                    + "Your pet may require immediate veterinary attention.\n\n"
                    + "- Contact an emergency veterinarian immediately.\n"
                    + "- Keep your pet calm and minimize unnecessary handling.\n"
                    + "- Do not administer human medicines.\n"
                    + "- Do not induce vomiting unless instructed by a veterinarian.\n\n"
                    + "Do not wait for an online diagnosis.";
        }

        if (question.matches("^(hi|hello|hey)[!.\\s]*$")) {
            return "Hello! Welcome to Animal360. -\n\n"
                    + "I am your demo pet healthcare assistant.\n\n"
                    + "I can provide general guidance about symptoms, "
                    + "vaccinations, nutrition, grooming and preventive care.\n\n"
                    + "Tell me your pet's species, age and concern.";
        }

        if (containsAny(question, "vomit", "diarrhea", "diarrhoea")) {
            return guidance(
                    "Digestive Health",
                    "Vomiting and diarrhoea can have many causes.\n\n"
                    + "- Provide access to fresh water.\n"
                    + "- Monitor appetite, activity and symptoms.\n"
                    + "- Contact your veterinarian for advice.\n"
                    + "- Repeated vomiting, blood, severe weakness or "
                    + "inability to retain water requires urgent care."
            );
        }

        if (containsAny(question, "not eating", "won't eat",
                "loss of appetite", "refusing food")) {

            return guidance(
                    "Loss of Appetite",
                    "Reduced appetite may indicate a health problem.\n\n"
                    + "Monitor activity, water intake and other symptoms. "
                    + "Contact a veterinarian promptly, especially for "
                    + "young animals, rabbits, birds or cats.\n\n"
                    + "A rabbit that stops eating needs urgent veterinary care."
            );
        }

        if (containsAny(question, "itch", "scratching",
                "hair loss", "rash", "fleas", "ticks")) {

            return guidance(
                    "Skin and Coat Health",
                    "Skin irritation may have several causes, including "
                    + "parasites, allergies or infections.\n\n"
                    + "- Check the skin gently for redness or wounds.\n"
                    + "- Keep bedding clean.\n"
                    + "- Avoid applying human creams or medicines.\n"
                    + "- Arrange a veterinary examination."
            );
        }

        if (question.contains("vaccin")) {
            return guidance(
                    "Vaccination Guidance",
                    "Vaccination requirements depend on species, age, "
                    + "health and local disease risks.\n\n"
                    + "Follow a veterinarian-approved schedule and "
                    + "maintain vaccination records in your Animal360 "
                    + "Digital Health Passport."
            );
        }

        if (containsAny(question, "food", "diet", "nutrition", "feeding")) {

            if (containsAny(question, "rabbit", "bunny")) {
                return guidance(
                        "Rabbit Nutrition",
                        "Adult rabbits generally need unlimited grass hay, "
                        + "appropriate leafy greens, measured rabbit pellets "
                        + "and fresh water. Introduce dietary changes gradually."
                );
            }

            if (containsAny(question, "cat", "kitten")) {
                return guidance(
                        "Cat Nutrition",
                        "Provide complete, balanced cat food suitable "
                        + "for your cat's life stage and fresh drinking water. "
                        + "Cats have specific nutritional requirements."
                );
            }

            if (containsAny(question, "dog", "puppy")) {
                return guidance(
                        "Dog Nutrition",
                        "Provide balanced dog food suitable for age, size "
                        + "and activity level. Avoid chocolate, grapes, "
                        + "raisins, onions and products containing xylitol."
                );
            }

            if (containsAny(question, "bird", "parrot", "budgie")) {
                return guidance(
                        "Bird Nutrition",
                        "Birds require species-specific diets. "
                        + "Many companion parrots benefit from appropriate "
                        + "formulated food and suitable vegetables. "
                        + "Consult an avian veterinarian."
                );
            }

            if (containsAny(question, "fish", "aquarium")) {
                return guidance(
                        "Fish Nutrition",
                        "Choose food appropriate for the fish species. "
                        + "Avoid overfeeding and maintain suitable water "
                        + "quality and temperature."
                );
            }

            if (containsAny(question, "snake", "reptile",
                    "turtle", "tortoise", "gecko")) {

                return guidance(
                        "Reptile Nutrition",
                        "Reptile diets vary considerably by species. "
                        + "Correct temperature, lighting and nutrition "
                        + "are essential. Consult an exotic animal veterinarian."
                );
            }

            return guidance(
                    "Pet Nutrition",
                    "Provide balanced, species-specific food appropriate "
                    + "for your pet's age and health. Ensure access to "
                    + "fresh water as appropriate for the species."
            );
        }

        if (containsAny(question, "groom", "bath", "hygiene")) {
            return guidance(
                    "Grooming and Hygiene",
                    "- Maintain clean bedding and living spaces.\n"
                    + "- Brush coats where appropriate.\n"
                    + "- Check nails, ears and skin regularly.\n"
                    + "- Use species-appropriate grooming methods and products."
            );
        }

        if (containsAny(question, "medicine", "tablet",
                "dosage", "antibiotic", "painkiller")) {

            return guidance(
                    "Medication Safety",
                    "Do not administer medication without veterinary advice. "
                    + "Medicines and dosages depend on species, weight, "
                    + "age and medical history. Some human medicines "
                    + "are toxic to animals."
            );
        }

        if (containsAny(question, "appointment", "clinic", "vet")) {
            return guidance(
                    "Veterinary Assistance",
                    "Visit Animal360's Vet & Diagnostic Connect section "
                    + "to explore listed veterinary services and book "
                    + "an appointment."
            );
        }

        return guidance(
                "Pet Healthcare Assistance",
                "Please provide the following information:\n\n"
                + "- Pet species\n"
                + "- Age\n"
                + "- Symptoms or concern\n"
                + "- When the symptoms started\n"
                + "- Changes in eating, drinking or activity\n\n"
                + "I can provide general information, but a veterinarian "
                + "must evaluate medical concerns."
        );
    }

    private boolean containsAny(String question, String... keywords) {
        for (String keyword : keywords) {
            if (question.contains(keyword)) {
                return true;
            }
        }
        return false;
    }

    private String guidance(String title, String content) {
        return title + "\n\n"
                + content
                + "\n\nThis is general information, not a medical diagnosis."
                + "\nAnimal360 Demo Assistant";
    }
}