from google import genai
from google.genai import types
from pydantic import BaseModel
from typing import Optional
from dotenv import load_dotenv
import os

from prompt import create_prompt

load_dotenv()

client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY")
)


# Invoice JSON structure
class InvoiceData(BaseModel):
    invoice_number: Optional[str] = None
    customer_name: Optional[str] = None
    amount: Optional[float] = None
    date: Optional[str] = None


# Resume JSON structure
class ResumeData(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    skills: list[str] = []
    education: list[str] = []
    experience: list[str] = []


def extract_information(document_type, document_text):

    if document_type == "invoice":
        schema = InvoiceData

    elif document_type == "resume":
        schema = ResumeData

    else:
        raise ValueError("Unsupported document type")

    prompt = create_prompt(document_type, document_text)

    response = client.models.generate_content(
        model="gemini-3.8-flash",
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=schema
        )
    )

    # Validate generated JSON
    result = schema.model_validate_json(response.text)

    return result.model_dump()