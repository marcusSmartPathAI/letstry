/*
  # Add vehicle information to customers table

  1. New Columns
    - `vehicle_year` (integer) - Year of the customer's vehicle
    - `vehicle_make` (text) - Make/brand of the vehicle (e.g., Toyota, Ford)
    - `vehicle_model` (text) - Model of the vehicle (e.g., Camry, F-150)

  2. Changes
    - Add three new columns to store vehicle information
    - Set default values to allow existing records to remain valid
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'customers' AND column_name = 'vehicle_year'
  ) THEN
    ALTER TABLE customers ADD COLUMN vehicle_year integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'customers' AND column_name = 'vehicle_make'
  ) THEN
    ALTER TABLE customers ADD COLUMN vehicle_make text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'customers' AND column_name = 'vehicle_model'
  ) THEN
    ALTER TABLE customers ADD COLUMN vehicle_model text;
  END IF;
END $$;