def create_prompt(document_type, document_text):

    prompt = f"""
    You are an intelligent document information extractor.

    Your task is to analyze the following {document_type}.

    Extract only the information that is
    actually available in the document.

    Do not invent missing information.
    If information is missing, return null.

    DOCUMENT:
    {document_text}
    """

    return prompt