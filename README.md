# Tagesschau Summarizer 📰🤖

Dieses Projekt automatisiert die Zusammenfassung der 20:00 Uhr Tagesschau mithilfe von Google Gemini (KI).

## Setup-Anleitung für Anfänger

### 1. Repository vorbereiten
1. Erstelle ein neues Repository auf GitHub.
2. Kopiere diesen Code in das Repository und pushe ihn.
3. Vernetze das Repository mit **Vercel** für das Frontend.

### 2. Dienste einrichten

#### Supabase (Datenbank)
1. Erstelle ein Projekt auf [supabase.com](https://supabase.com).
2. Gehe zum **SQL Editor** und führe folgenden Befehl aus:
   ```sql
   create table summaries (
     id bigint primary key generated always as identity,
     video_id text unique not null,
     title text,
     summary_text text,
     visual_descriptions text,
     created_at timestamptz default now()
   );
   ```
3. Kopiere die URL und den API Key (Anon und Service Role) in deine Umgebungsvariablen.

#### Google Gemini (KI)
1. Hol dir einen API Key im [Google AI Studio](https://aistudio.google.com/).
2. Aktiviere den kostenlosen Plan für Gemini 1.5 Flash.

#### Resend (E-Mail)
1. Erstelle einen Account auf [resend.com](https://resend.com).
2. Hol dir einen API Key.

### 3. Umgebungsvariablen (Secrets)

#### In GitHub (für den Cronjob)
Gehe zu deinem GitHub Repo -> Settings -> Secrets and variables -> Actions.
Füge folgende **New repository secrets** hinzu:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (WICHTIG: Nicht der Anon Key!)
- `GEMINI_API_KEY`
- `RESEND_API_KEY`
- `NOTIFICATION_EMAIL` (Deine E-Mail-Adresse)

#### In Vercel (für das Web-Frontend)
Füge diese Variablen in den Vercel UI Settings hinzu:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### 4. Funktionsweise
- **Täglich um 20:30 Uhr** startet GitHub Actions automatisch ein Node.js Skript.
- Es sucht nach dem neuesten Video in der Tagesschau Playlist.
- Es lädt das Video herunter, lässt es von Gemini analysieren und speichert das Ergebnis.
- Du erhältst eine E-Mail mit der Zusammenfassung.
- Die Webseite aktualisiert sich automatisch mit dem neuen Eintrag.

Viel Erfolg! 🚀
