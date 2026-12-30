import os
import uuid

import chromadb
from dotenv import load_dotenv
from google import genai
from google.genai import types
from pypdf import PdfReader
from langchain_text_splitters import RecursiveCharacterTextSplitter

load_dotenv()

client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY")
)

# Create persistent ChromaDB database
db = chromadb.PersistentClient(
    path="./chroma_db"
)

collection = db.get_or_create_collection(
    name="document_qa"
)


# Read PDF or TXT file
def read_document(file_path):

    if file_path.lower().endswith(".pdf"):
        reader = PdfReader(file_path)

        text = "\n".join(
            page.extract_text() or ""
            for page in reader.pages
        )

    elif file_path.lower().endswith(".txt"):
        with open(file_path, "r", encoding="utf-8") as file:
            text = file.read()

    else:
        raise ValueError("Only PDF and TXT files are supported")

    if not text.strip():
        raise ValueError("No readable text found in document")

    return text


# Split document into smaller chunks
def split_document(text):

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=50
    )

    return splitter.split_text(text)


# Generate Gemini embeddings
def get_embedding(text, task_type):

    response = client.models.embed_content(
        model="gemini-embedding-001",
        contents=text,
        config=types.EmbedContentConfig(
            task_type=task_type
        )
    )

    return response.embeddings[0].values


# Store document chunks in ChromaDB
def store_document(chunks, source):

    collection.delete(
        where={"source": source}
    )

    for i, chunk in enumerate(chunks):

        embedding = get_embedding(
            chunk,
            "RETRIEVAL_DOCUMENT"
        )

        collection.add(
            ids=[str(uuid.uuid4())],
            documents=[chunk],
            embeddings=[embedding],
            metadatas=[{
                "source": source,
                "chunk": i
            }]
        )

    print("\nDocument successfully stored!")


# Retrieve relevant information
def retrieve_context(question):

    query_embedding = get_embedding(
        question,
        "RETRIEVAL_QUERY"
    )

    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=3
    )

    documents = results["documents"][0]

    return "\n\n".join(documents)


# Generate answer using Gemini
def answer_question(question):

    context = retrieve_context(question)

    prompt = f"""
    Answer the question using ONLY the context below.

    If the answer is not available in the context,
    clearly say that the document does not contain
    enough information.

    CONTEXT:
    {context}

    QUESTION:
    {question}
    """

    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt
    )

    return response.text


# Main application
print("================================")
print("     RAG DOCUMENT ASSISTANT")
print("================================")

file_path = input(
    "\nEnter PDF/TXT file path: "
).strip().strip('"')

try:

    document = read_document(file_path)

    chunks = split_document(document)

    print("\nTotal chunks:", len(chunks))

    store_document(chunks, file_path)

    print("\nYou can now ask questions!")
    print("Type exit to stop.")

    while True:

        question = input("\nYour question: ")

        if question.lower().strip() == "exit":
            print("Thank you!")
            break

        if not question.strip():
            continue

        answer = answer_question(question)

        print("\nAI ANSWER:")
        print(answer)

except Exception as e:
    print("\nError:", e)