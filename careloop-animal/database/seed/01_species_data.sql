-- Animal360 companion animal reference data
-- Contains no user or medical records.
-- Intended for fresh database installations.

BEGIN;

INSERT INTO public.species
    (animal_group, species_name, common_name)
VALUES
    ('Mammal', 'Dog', 'Dog'),
    ('Mammal', 'Cat', 'Cat'),
    ('Mammal', 'Rabbit', 'Rabbit'),
    ('Mammal', 'Hamster', 'Hamster'),
    ('Mammal', 'Guinea Pig', 'Guinea Pig'),
    ('Mammal', 'Mouse', 'Mouse'),
    ('Mammal', 'Rat', 'Rat'),
    ('Bird', 'Budgerigar', 'Budgie'),
    ('Bird', 'Parrot', 'Parrot'),
    ('Bird', 'Cockatiel', 'Cockatiel'),
    ('Bird', 'Finch', 'Finch'),
    ('Fish', 'Goldfish', 'Goldfish'),
    ('Fish', 'Betta', 'Betta Fish'),
    ('Fish', 'Guppy', 'Guppy'),
    ('Reptile', 'Turtle', 'Turtle'),
    ('Reptile', 'Tortoise', 'Tortoise'),
    ('Reptile', 'Gecko', 'Gecko'),
    ('Reptile', 'Snake', 'Pet Snake'),
    ('Amphibian', 'Frog', 'Frog'),
    ('Amphibian', 'Axolotl', 'Axolotl'),
    ('Arachnid', 'Tarantula', 'Tarantula'),
    ('Arachnid', 'Jumping Spider', 'Jumping Spider'),
    ('Invertebrate', 'Hermit Crab', 'Hermit Crab'),
    ('Invertebrate', 'Snail', 'Pet Snail')
ON CONFLICT (species_name) DO NOTHING;

COMMIT;
