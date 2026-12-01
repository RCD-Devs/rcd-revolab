-- El PDF del certificado se genera al descargar; pdfKey queda solo como legado.
ALTER TABLE "Certificate" ALTER COLUMN "pdfKey" DROP NOT NULL;
