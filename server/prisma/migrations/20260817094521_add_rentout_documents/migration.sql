-- CreateTable
CREATE TABLE "RentoutDocument" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "rentoutId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "uploadedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RentoutDocument_rentoutId_fkey" FOREIGN KEY ("rentoutId") REFERENCES "Rentout" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
