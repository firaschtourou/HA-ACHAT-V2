
from pathlib import Path
import sys

from docling.document_converter import DocumentConverter


def main():
    if len(sys.argv) < 2:
        print('Utilisation : python test_docling.py "chemin_du_devis.pdf"')
        raise SystemExit(1)

    file_path = Path(sys.argv[1]).resolve()

    if not file_path.is_file():
        print(f"Erreur : fichier introuvable : {file_path}")
        raise SystemExit(1)

    print(f"Document à analyser : {file_path}")
    print("Démarrage de Docling...")

    try:
        converter = DocumentConverter()
        result = converter.convert(str(file_path))

        markdown = result.document.export_to_markdown()

        output_path = file_path.with_name(
            f"{file_path.stem}_extraction.md"
        )
        output_path.write_text(markdown, encoding="utf-8")

        print("\nExtraction terminée.")
        print(f"Résultat enregistré dans : {output_path}")
        print("\n--- Aperçu du contenu extrait ---\n")
        print(markdown[:5000])

    except Exception as error:
        print(f"\nErreur pendant l'extraction : {error}")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
