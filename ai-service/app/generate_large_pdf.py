import os
import random
from reportlab.pdfgen import canvas

TARGET_SIZE_MB = 30
OUTPUT_FILE = "test_15MB.pdf"

c = canvas.Canvas(OUTPUT_FILE)

for page in range(1000):
    c.drawString(50, 800, f"PDF Upload Test - Page {page + 1}")

    for i in range(1000):
        text = "".join(
            random.choices(
                "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
                k=100
            )
        )
        c.drawString(50, 780 - i * 7, text)

    c.showPage()

c.save()

size = os.path.getsize(OUTPUT_FILE) / (1024 * 1024)
print(f"PDF generated: {size:.2f} MB")
