-- Vehicles were removed from the app: drop the vehicle-only columns and the
-- admin toggle. (None of these columns is indexed, so DROP COLUMN works.)
ALTER TABLE "assets" DROP COLUMN "vehicleYear";
ALTER TABLE "assets" DROP COLUMN "vin";
ALTER TABLE "assets" DROP COLUMN "registrationPlate";
ALTER TABLE "assets" DROP COLUMN "odometerKm";
ALTER TABLE "assets" DROP COLUMN "fuelType";
ALTER TABLE "assets" DROP COLUMN "transmission";
ALTER TABLE "assets" DROP COLUMN "bodyType";
ALTER TABLE "assets" DROP COLUMN "engineSize";
ALTER TABLE "assets" DROP COLUMN "color";
ALTER TABLE "app_settings" DROP COLUMN "vehiclesEnabled";
