"""Рисует значки Репетитора в docs/icons: белая «Р» на синем, как значок вкладки."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "docs" / "icons"


def draw(size, maskable):
    n = size * 4
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, n - 1, n - 1], radius=0 if maskable else n * 0.22, fill="#5b6cff")
    font = ImageFont.truetype("segoeuib.ttf", int(n * (0.5 if maskable else 0.66)))
    d.text((n / 2, n / 2), "Р", font=font, fill="white", anchor="mm")
    return img.resize((size, size), Image.LANCZOS)


draw(192, False).save(OUT / "icon-192.png")
draw(512, False).save(OUT / "icon-512.png")
draw(512, True).save(OUT / "maskable-512.png")
print("ok")
