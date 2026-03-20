import { supabase } from '@/lib/supabase';
import { Newspaper, Video, Calendar } from 'lucide-react';

export const revalidate = 3600; // Cache für 1 Stunde

async function getSummaries() {
  const { data, error } = await supabase
    .from('summaries')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching summaries:', error);
    return [];
  }
  return data;
}

export default async function Home() {
  const summaries = await getSummaries();

  return (
    <main className="min-h-screen p-8 max-w-5xl mx-auto">
      <header className="mb-16 flex flex-col items-center text-center">
        <h1 className="text-5xl font-extrabold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500">
          Tagesschau Summarizer
        </h1>
        <p className="text-gray-400 text-lg">
          KI-generierte Zusammenfassungen für eilige Nachrichtenleser.
        </p>
      </header>

      {summaries.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-20 glass-card">
          <Newspaper className="w-12 h-12 mb-4 text-blue-400" />
          <p className="text-gray-300">Noch keine Analysen vorhanden. Die Automatisierung läuft ab 20:30 Uhr.</p>
        </div>
      ) : (
        <div className="space-y-12">
          {summaries.map((item: any) => (
            <div key={item.id} className="glass-card p-6 md:p-10 transition-transform hover:scale-[1.01]">
              <div className="flex flex-wrap items-center gap-4 mb-6 text-sm text-blue-300 font-medium">
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {new Date(item.created_at).toLocaleDateString('de-DE', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
                <span className="flex items-center gap-1">
                   <Video className="w-4 h-4" />
                   ID: {item.video_id}
                </span>
              </div>

              <h2 className="text-2xl md:text-3xl font-bold mb-6 text-white leading-tight">
                {item.title || 'Tagesschau Zusammenfassung'}
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <section>
                  <h3 className="text-blue-400 text-xs font-bold uppercase tracking-widest mb-3">Zusammenfassung</h3>
                  <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">
                    {item.summary_text}
                  </p>
                </section>

                <section>
                   <h3 className="text-purple-400 text-xs font-bold uppercase tracking-widest mb-3">Visuelle Beschreibung</h3>
                   <div className="bg-white/5 rounded-lg p-4 border border-white/10 text-gray-300 italic text-sm">
                     {item.visual_descriptions}
                   </div>
                </section>
              </div>

              <div className="mt-8 flex justify-end">
                <a
                  href={`https://youtube.com/watch?v=${item.video_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded-full font-semibold text-sm transition-colors"
                >
                  Video ansehen
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      <footer className="mt-20 text-center text-gray-500 border-t border-white/10 pt-8 pb-10">
        <p>© {new Date().getFullYear()} Tagesschau Summarizer • Built with Gemini & Next.js</p>
      </footer>
    </main>
  );
}
