from PIL import Image, ImageDraw, ImageFont
import os
import subprocess
import math

SIZE = 1024
img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
draw = ImageDraw.Draw(img)

# Background rounded square
draw.rounded_rectangle([0, 0, SIZE, SIZE], radius=220, fill=(15, 15, 30))

# Subtle gradient (top lighter)
overlay = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
odraw = ImageDraw.Draw(overlay)
for y in range(SIZE):
    alpha = int(25 * max(0, 1 - y / (SIZE * 0.6)))
    odraw.line([(0, y), (SIZE, y)], fill=(100, 130, 255, alpha))
img = Image.alpha_composite(img, overlay)
draw = ImageDraw.Draw(img)

cx, cy = SIZE // 2, SIZE // 2 - 40

# Cloud shape - built from circles and rectangles
cloud_color = (100, 135, 255)

# Main body rectangle
draw.rounded_rectangle([cx - 240, cy - 20, cx + 240, cy + 100], radius=50, fill=cloud_color)

# Top center bump (large)
draw.ellipse([cx - 140, cy - 160, cx + 140, cy + 40], fill=cloud_color)

# Left bump
draw.ellipse([cx - 280, cy - 80, cx - 60, cy + 100], fill=cloud_color)

# Right bump
draw.ellipse([cx + 40, cy - 110, cx + 270, cy + 80], fill=cloud_color)

# Transfer arrows below cloud - two arrows side by side
arrow_color = (255, 255, 255)
arrow_y_start = cy + 140

# Up arrow (left side)
up_cx = cx - 100
up_tip = arrow_y_start + 10
up_base = arrow_y_start + 200
shaft = 22
head = 65

up_arrow = [
    (up_cx, up_tip),
    (up_cx - head, up_tip + 80),
    (up_cx - shaft, up_tip + 80),
    (up_cx - shaft, up_base),
    (up_cx + shaft, up_base),
    (up_cx + shaft, up_tip + 80),
    (up_cx + head, up_tip + 80),
]
draw.polygon(up_arrow, fill=arrow_color)

# Down arrow (right side)
dn_cx = cx + 100
dn_tip = arrow_y_start + 200
dn_base = arrow_y_start + 10

dn_arrow = [
    (dn_cx, dn_tip),
    (dn_cx - head, dn_tip - 80),
    (dn_cx - shaft, dn_tip - 80),
    (dn_cx - shaft, dn_base),
    (dn_cx + shaft, dn_base),
    (dn_cx + shaft, dn_tip - 80),
    (dn_cx + head, dn_tip - 80),
]
draw.polygon(dn_arrow, fill=arrow_color)

# Save 1024 PNG
icon_path = os.path.join(os.path.dirname(__file__), 'icon.png')
img.save(icon_path, 'PNG')
print(f"Saved {icon_path}")

# Generate .iconset
iconset_dir = os.path.join(os.path.dirname(__file__), 'icon.iconset')
os.makedirs(iconset_dir, exist_ok=True)

sizes = [16, 32, 64, 128, 256, 512]
for s in sizes:
    resized = img.resize((s, s), Image.LANCZOS)
    resized.save(os.path.join(iconset_dir, f'icon_{s}x{s}.png'), 'PNG')
    resized2x = img.resize((s * 2, s * 2), Image.LANCZOS)
    resized2x.save(os.path.join(iconset_dir, f'icon_{s}x{s}@2x.png'), 'PNG')

icns_path = os.path.join(os.path.dirname(__file__), 'icon.icns')
subprocess.run(['iconutil', '-c', 'icns', iconset_dir, '-o', icns_path], check=True)
print(f"Saved {icns_path}")
