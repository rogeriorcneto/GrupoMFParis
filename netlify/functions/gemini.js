exports.handler = async (event, context) => {
  // API Key segura via environment variables
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY
  
  if (!GEMINI_API_KEY) {
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, error: 'GEMINI_API_KEY não configurada' })
    }
  }

  try {
    const { messages, systemInstruction } = JSON.parse(event.body)
    
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          { role: 'user', parts: [{ text: systemInstruction }] },
          { role: 'model', parts: [{ text: 'Entendido, tenho acesso a todos os dados do CRM. Vou responder de forma direta e natural.' }] },
          ...messages.map(m => {
            const parts = []
            if (m.attachments && m.attachments.length > 0) {
              for (const att of m.attachments) {
                parts.push({ inline_data: { mime_type: att.mimeType, data: att.data } })
              }
            }
            if (m.content) {
              parts.push({ text: m.content })
            }
            return {
              role: m.role === 'assistant' ? 'model' : 'user',
              parts,
            }
          })
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 8192,
          thinkingConfig: { thinkingBudget: 1024 }
        }
      })
    })

    const data = await response.json()
    if (!response.ok || !data.candidates) {
      const errMsg = data.error?.message || JSON.stringify(data)
      return { statusCode: 500, body: JSON.stringify({ success: false, error: errMsg }) }
    }
    const result = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Sem resposta da IA.'

    return {
      statusCode: 200,
      body: JSON.stringify({ success: true, response: result })
    }
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, error: error.message })
    }
  }
}
