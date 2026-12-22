-- CreateTable
CREATE TABLE "Picture" (
    "id" SERIAL NOT NULL,
    "filename" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "uploadedBy" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Picture_pkey" PRIMARY KEY ("id")
);
