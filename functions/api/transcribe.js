
export async function onRequestPost({ request, env }) {
  try {
    // Check API key
    if (!env.GROQ_API_KEY) {
      return json({
        error: 'Secret با نام GROQ_API_KEY در Cloudflare تنظیم نشده است.'
      }, 500);
    }

    // Receive uploaded audio
    const incoming = await request.formData();
    const file = incoming.get('file');

    if (!(file instanceof File)) {
      return json({
        error: 'فایل صوتی دریافت نشد.'
      }, 400);
    }

    // Maximum file size: 25 MB
    if (file.size === 0) {
      return json({
        error: 'فایل صوتی خالی است.'
      }, 400);
    }

    if (file.size > 25 * 1024 * 1024) {
      return json({
        error: 'حداکثر حجم فایل ۲۵ مگابایت است.'
      }, 413);
    }

    // Prepare Groq request
    const form = new FormData();

    form.append('file', file, file.name || 'song.mp3');
    form.append('model', 'whisper-large-v3');
    form.append('language', 'fa');
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'word');

    // Send audio to Groq
    const upstream = await fetch(
      'https://api.groq.com/openai/v1/audio/transcriptions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.GROQ_API_KEY}`
        },
        body: form
      }
    );

    const raw = await upstream.text();

    // Handle API errors
    if (!upstream.ok) {
      return json({
        error: `خطای Groq (${upstream.status}): ${raw.slice(0, 900)}`
      }, upstream.status);
    }

    // Parse transcription
    const result = JSON.parse(raw);

    return json({
      text: result.text || '',
      duration: result.duration || 0,
      words: result.words || [],
      language: result.language || 'fa'
    });

  } catch (error) {
    return json({
      error: error?.message || 'خطای داخلی در تحلیل فایل.'
    }, 500);
  }
}

// JSON response helper
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store'
    }
  });
}
