const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { GoogleAIFileManager } = require("@google/generative-ai/server");
const { Resend } = require('resend');
const Parser = require('rss-parser');
const ytdl = require('@distube/ytdl-core');

// ENV CHECK
const requiredEnv = [
  'SUPABASE_URL', 
  'SUPABASE_SERVICE_ROLE_KEY', 
  'GEMINI_API_KEY', 
  'RESEND_API_KEY', 
  'NOTIFICATION_EMAIL'
];

requiredEnv.forEach(env => {
  if (!process.env[env]) {
    console.error(`Missing Environment Variable: ${env}`);
    process.exit(1);
  }
});

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const fileManager = new GoogleAIFileManager(process.env.GEMINI_API_KEY);
const resend = new Resend(process.env.RESEND_API_KEY);
const parser = new Parser();

async function processVideo() {
  try {
    console.log('--- Start: Tagesschau Summarizer Automation ---');
    
    // 1. YouTube RSS Feed auslesen
    // Playlist ID: PL4A2F331EE86DCC22
    const feedUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=PL4A2F331EE86DCC22`;
    const feed = await parser.parseURL(feedUrl);
    
    if (!feed.items || feed.items.length === 0) {
      console.log('Keine Videos im Feed gefunden.');
      return;
    }

    const latestVideo = feed.items[0];
    const videoId = latestVideo.id.split(':').pop(); // yt:video:ID -> ID
    const videoTitle = latestVideo.title;

    console.log(`Neuestes Video gefunden: ${videoTitle} (${videoId})`);

    // 2. Prüfen, ob Video bereits in Supabase existiert
    const { data: existing, error: checkError } = await supabase
      .from('summaries')
      .select('video_id')
      .eq('video_id', videoId)
      .single();

    if (existing) {
      console.log('Video wurde bereits verarbeitet. Ende.');
      return;
    }

    // 3. Video temporär herunterladen
    console.log('Video wird heruntergeladen...');
    const videoPath = path.join(__dirname, 'temp_video.mp4');
    
    await new Promise((resolve, reject) => {
      ytdl(`https://www.youtube.com/watch?v=${videoId}`, { quality: 'lowestvideo', filter: 'videoandaudio' }) // Kleine Qualität für schnellere Analyse
        .pipe(fs.createWriteStream(videoPath))
        .on('finish', resolve)
        .on('error', reject);
    });

    // 4. Video zu Google Gemini hochladen
    console.log('Video wird zu Gemini hochgeladen...');
    const uploadResult = await fileManager.uploadFile(videoPath, {
      mimeType: "video/mp4",
      displayName: videoTitle,
    });

    let file = await fileManager.getFile(uploadResult.file.name);
    while (file.state === "PROCESSING") {
      process.stdout.write(".");
      await new Promise((resolve) => setTimeout(resolve, 5000));
      file = await fileManager.getFile(uploadResult.file.name);
    }

    if (file.state !== "ACTIVE") {
      throw new Error(`Upload fehlgeschlagen: ${file.state}`);
    }
    console.log('\nVideo ist ACTIVE.');

    // 5. Analyse mit Gemini
    console.log('KI-Analyse läuft...');
    const model = genAI.getGenerativeModel({ model: "gemini-3.1-flash-lite-preview" });
    
    const prompt = `Du bist Nachrichtenredakteur. Dein Wissen endet 2025, daher beziehe dich AUSSCHLIESSLICH auf das angehängte Video. Fasse die Nachrichtensendung zusammen. Gib die Antwort als JSON zurück mit den Feldern: summary_text (inhaltliche Zusammenfassung) und visual_descriptions (was wird gezeigt: Bilder, Grafiken).`;

    const result = await model.generateContent([
      {
        fileData: {
          mimeType: file.mimeType,
          fileUri: file.uri,
        },
      },
      { text: prompt },
    ]);

    let responseText = result.response.text();
    // JSON Extraktion falls Model Markdown zurückgibt
    if (responseText.includes('```json')) {
      responseText = responseText.split('```json')[1].split('```')[0].trim();
    } else if (responseText.includes('```')) {
       responseText = responseText.split('```')[1].trim();
    }
    
    const analysis = JSON.parse(responseText);

    // 6. Speichern in Supabase
    console.log('Ergebnis in Supabase speichern...');
    const { error: insertError } = await supabase
      .from('summaries')
      .insert({
        video_id: videoId,
        title: videoTitle,
        summary_text: analysis.summary_text,
        visual_descriptions: analysis.visual_descriptions,
        created_at: new Date()
      });

    if (insertError) throw insertError;

    // 7. E-Mail senden
    console.log('E-Mail wird versendet...');
    await resend.emails.send({
      from: 'Tagesschau-Summarizer <onboarding@resend.dev>', // Verifizierte Domain nutzen wenn möglich
      to: process.env.NOTIFICATION_EMAIL,
      subject: `Zusammenfassung: ${videoTitle}`,
      html: `
        <h2>${videoTitle}</h2>
        <p><strong>Zusammenfassung:</strong> ${analysis.summary_text}</p>
        <p><strong>Visualisierung:</strong> ${analysis.visual_descriptions}</p>
        <br>
        <a href="https://youtube.com/watch?v=${videoId}">Video auf YouTube ansehen</a>
      `
    });

    // Aufräumen
    fs.unlinkSync(videoPath);
    await fileManager.deleteFile(file.name);
    
    console.log('--- Erfolg: Prozess abgeschlossen ---');

  } catch (error) {
    console.error('CRITIAL ERROR:', error);
    process.exit(1);
  }
}

processVideo();
