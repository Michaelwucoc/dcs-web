/*
  Warnings:

  - A unique constraint covering the columns `[name]` on the table `Picture` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Picture_name_key" ON "Picture"("name");
