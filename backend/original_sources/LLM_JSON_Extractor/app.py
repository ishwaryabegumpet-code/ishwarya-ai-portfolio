import json
from extractor import extract_information

print("================================")
print("     AI RESUME / INVOICE EXTRACTOR")
print("================================")

document_type = input(
    "Enter document type (invoice/resume): "
).lower().strip()

print("\nPaste your document below.")
print("When finished, type END on a new line:")

lines = []

while True:
    line = input()
    if line.strip().upper() == "END":
        break
    lines.append(line)

document_text = "\n".join(lines)

try:
    result = extract_information(
        document_type,
        document_text
    )

    print("\nEXTRACTED JSON:")
    print(json.dumps(result, indent=4))

except Exception as e:
    print("Error:", e)