// BB2 Ponte: collega melonDS al BB2 Tracker.
//
// Cerca il processo di melonDS, trova dentro la sua memoria la RAM principale del Nintendo DS emulato e la
// mette a disposizione della pagina del tracker con un piccolo server HTTP su 127.0.0.1 (solo questo PC).
// Legge e basta: non scrive mai nella memoria di melonDS e non legge nient'altro che la RAM del DS.
//
// Come trova la RAM del DS: all'avvio di un gioco il DS copia l'intestazione della cartuccia all'indirizzo
// 0x027FFE00, cioè 0x200 byte prima della fine della RAM (4 MB in modalità DS). Si cercano in memoria le copie
// dell'intestazione (riconoscibili dal logo Nintendo) e, per ognuna, si controlla che il codice ARM9 del gioco
// sia al suo posto in quella che sarebbe la RAM, confrontandolo con la ROM che melonDS tiene in memoria.
//
// Licenza: GPL v3 o successiva (come il resto di BB2 Tracker).

using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

namespace BB2Ponte;

static class Programma
{
    public const string Versione = "0.1.2";
    public const int Porta = 47123;

    static readonly Sessione sessione = new();

    /** Nome (o parte del nome) del processo da cercare: melonDS, oppure un altro con --processo nome. */
    public static string NomeProcesso = "melonDS";

    static async Task Main(string[] args)
    {
        int i = Array.IndexOf(args, "--processo");
        if (i >= 0 && i + 1 < args.Length) NomeProcesso = args[i + 1];
        Console.OutputEncoding = Encoding.UTF8;
        Console.Title = "BB2 Ponte " + Versione;
        Scrivi(ConsoleColor.Cyan, $"BB2 Ponte {Versione}");
        Console.WriteLine("IT: lascia aperta questa finestra mentre giochi con melonDS, poi apri la pagina del tracker.");
        Console.WriteLine("EN: keep this window open while you play in melonDS, then open the tracker page.");
        Console.WriteLine();

        TcpListener server;
        try
        {
            server = new TcpListener(IPAddress.Loopback, Porta);
            server.Start();
        }
        catch (SocketException)
        {
            Scrivi(ConsoleColor.Red, $"La porta {Porta} è già in uso: forse BB2 Ponte è già aperto. / Port {Porta} already in use: BB2 Ponte may already be running.");
            Console.ReadKey();
            return;
        }
        Console.WriteLine($"In ascolto su / Listening on http://127.0.0.1:{Porta}");

        _ = Task.Run(Sorveglia);
        while (true)
        {
            var client = await server.AcceptTcpClientAsync();
            _ = Task.Run(() => Http.Gestisci(client, sessione));
        }
    }

    /** Controlla di continuo melonDS: si collega quando parte, ricerca la RAM quando cambia gioco. */
    static async Task Sorveglia()
    {
        string ultimo = "";
        while (true)
        {
            try { sessione.Aggiorna(); } catch (Exception e) { sessione.Errore = e.Message; }
            var stato = sessione.Descrizione();
            if (stato != ultimo)
            {
                ultimo = stato;
                Scrivi(sessione.RamVerificata ? ConsoleColor.Green : ConsoleColor.Yellow, $"[{DateTime.Now:HH:mm:ss}] {stato}");
            }
            await Task.Delay(1500);
        }
    }

    public static void Scrivi(ConsoleColor colore, string testo)
    {
        var prima = Console.ForegroundColor;
        Console.ForegroundColor = colore;
        Console.WriteLine(testo);
        Console.ForegroundColor = prima;
    }
}

/** Il collegamento con un processo di melonDS e la posizione della RAM del DS al suo interno. */
sealed class Sessione
{
    static readonly byte[] Logo = [0x24, 0xFF, 0xAE, 0x51, 0x69, 0x9A, 0xA2, 0x21, 0x3D, 0x84, 0x82, 0x0A, 0x84, 0xE4, 0x09, 0xAD];
    // dove sta l'intestazione (0x027FFE00) dentro la RAM: modalità DS (4 MB) o DSi (16 MB, mirror a 8 MB)
    static readonly long[] OffsetIntestazione = [0xFFFE00, 0x7FFE00, 0x3FFE00];

    readonly object blocco = new();
    public Process? Processo;
    IntPtr maniglia;
    public long Base;          // indirizzo nel processo dove inizia la RAM del DS (0x02000000)
    public long DimRam;        // 4, 8 o 16 MB
    public bool RamVerificata;
    public string Titolo = "", Codice = "";
    public string? Errore;
    public int Candidati;
    DateTime ultimaRicerca = DateTime.MinValue;

    public string Descrizione()
    {
        if (Processo == null) return "melonDS non trovato: aprilo e carica la ROM / melonDS not found: open it and load the ROM";
        if (!RamVerificata) return $"melonDS trovato (pid {Processo.Id}), cerco la RAM del DS… / melonDS found, looking for the DS RAM…" + (Errore != null ? $" ({Errore})" : "");
        return $"Collegato a melonDS (pid {Processo.Id}): {Titolo} {Codice}, modalità {(DimRam == 0x400000 ? "DS" : "DSi")} / Connected";
    }

    public void Aggiorna()
    {
        lock (blocco)
        {
            if (Processo != null && Processo.HasExited) Chiudi();
            if (Processo == null)
            {
                var p = Process.GetProcesses().FirstOrDefault(x => x.ProcessName.Contains(Programma.NomeProcesso, StringComparison.OrdinalIgnoreCase) && x.Id != Environment.ProcessId);
                if (p == null) return;
                maniglia = Win.OpenProcess(Win.PROCESS_VM_READ | Win.PROCESS_QUERY_INFORMATION, false, p.Id);
                if (maniglia == IntPtr.Zero) { Errore = "accesso negato / access denied"; return; }
                Processo = p;
                Errore = null;
            }
            // la RAM trovata è ancora valida? (cambio di gioco, reset)
            if (RamVerificata && !IntestazioneAncoraLi()) RamVerificata = false;
            if (!RamVerificata && DateTime.Now - ultimaRicerca > TimeSpan.FromSeconds(3)) Cerca();
            else if (RamVerificata && CambiScelta == 0 && DateTime.Now - ultimaRicerca > TimeSpan.FromSeconds(10)) Cerca();
        }
    }

    void Chiudi()
    {
        if (maniglia != IntPtr.Zero) Win.CloseHandle(maniglia);
        maniglia = IntPtr.Zero;
        Processo = null;
        RamVerificata = false;
        Base = 0;
    }

    long offIntestazione;

    bool IntestazioneAncoraLi()
    {
        var h = Leggi(Base + offIntestazione + 0xC0, Logo.Length);
        return h != null && h.AsSpan().SequenceEqual(Logo);
    }

    /** Cerca la RAM del DS in tutta la memoria leggibile di melonDS. */
    void Cerca()
    {
        ultimaRicerca = DateTime.Now;
        var intestazioni = new List<long>();
        foreach (var (inizio, dim) in Regioni())
        {
            const int Pezzo = 32 << 20;
            for (long p = 0; p < dim; p += Pezzo - Logo.Length)
            {
                int n = (int)Math.Min(Pezzo, dim - p);
                var dati = Leggi(inizio + p, n);
                if (dati == null) break;
                var s = dati.AsSpan();
                int i = 0;
                while (true)
                {
                    int k = s[i..].IndexOf(Logo);
                    if (k < 0) break;
                    long indirizzo = inizio + p + i + k - 0xC0;
                    if (!intestazioni.Contains(indirizzo)) intestazioni.Add(indirizzo);
                    i += k + 1;
                    if (intestazioni.Count > 200) break;
                }
            }
        }
        Candidati = intestazioni.Count;
        Diagnosi.Clear();
        foreach (var h in intestazioni) Diagnosi.Add($"intestazione 0x{h:X} ({DescriviRegione(h)})");

        // 1. le copie dell'intestazione che potrebbero stare in RAM: l'inizio del codice ARM9 (che il gioco non
        //    decomprime) deve coincidere con quello della ROM che melonDS tiene in memoria
        var verificati = new List<(long baseRam, long dimRam, long off, byte[] intest)>();
        foreach (var h in intestazioni)
        {
            var intest = Leggi(h, 0x170);
            if (intest == null) continue;
            uint arm9Rom = BitConverter.ToUInt32(intest, 0x20);
            uint arm9Ram = BitConverter.ToUInt32(intest, 0x28);
            foreach (var off in OffsetIntestazione)
            {
                long baseRam = h - off;
                long dimRam = off == 0x3FFE00 ? 0x400000 : 0x1000000;   // DS: 4 MB; DSi: 16 MB
                long offArm9 = arm9Ram - 0x02000000L;
                if (offArm9 < 0 || offArm9 + 0x1100 > off) continue;
                if (verificati.Any(v => v.baseRam == baseRam)) continue;
                if (intestazioni.Any(rom => rom != h && CodiceCoincide(baseRam + offArm9, rom + arm9Rom)))
                    verificati.Add((baseRam, dimRam, off, intest));
            }
        }
        if (verificati.Count == 0)
        {
            Errore = intestazioni.Count == 0 ? "nessun gioco caricato / no game loaded" : $"{intestazioni.Count} intestazioni, RAM non verificata / RAM not verified";
            return;
        }

        // 2. melonDS può tenere anche copie ferme della RAM: vince quella che cambia nel tempo (la RAM viva)
        var prima = verificati.Select(v => LeggiAPagine(v.baseRam, 0x400000, out _)).ToList();
        Thread.Sleep(400);
        int migliore = 0;
        long piuCambi = -1;
        for (int i = 0; i < verificati.Count; i++)
        {
            var dopo = LeggiAPagine(verificati[i].baseRam, 0x400000, out int pagine);
            long cambi = 0;
            if (prima[i] != null && dopo != null)
                for (int j = 0; j < dopo.Length; j += 4) if (dopo[j] != prima[i]![j]) cambi++;
            Diagnosi.Add($"RAM candidata 0x{verificati[i].baseRam:X} ({(verificati[i].dimRam == 0x400000 ? "DS" : "DSi")}): " +
                         $"{cambi} cambi, {pagine}/1024 pagine leggibili ({DescriviRegione(verificati[i].baseRam)})");
            if (cambi > piuCambi) { piuCambi = cambi; migliore = i; }
        }
        var scelta = verificati[migliore];
        Base = scelta.baseRam;
        DimRam = scelta.dimRam;
        offIntestazione = scelta.off;
        CambiScelta = piuCambi;
        RamVerificata = true;
        Titolo = Encoding.ASCII.GetString(scelta.intest, 0, 12).TrimEnd('\0');
        Codice = Encoding.ASCII.GetString(scelta.intest, 12, 4);
        Errore = null;
    }

    public readonly List<string> Diagnosi = [];
    public long CambiScelta;

    string DescriviRegione(long indirizzo)
    {
        if (Win.VirtualQueryEx(maniglia, (IntPtr)indirizzo, out var m, Marshal.SizeOf<Win.MEMORY_BASIC_INFORMATION>()) == 0) return "?";
        string tipo = m.Type switch { 0x20000 => "privata", 0x40000 => "mappata", 0x1000000 => "immagine", _ => $"tipo {m.Type:X}" };
        return $"{tipo}, regione {(long)m.RegionSize / 1024} KB, protezione {m.Protect:X}";
    }

    /**
     * Il codice ARM9 del gioco è davvero lì? Confronto l'inizio del codice (che il gioco non decomprime) tra la RAM
     * candidata e la ROM, solo i blocchi con contenuto vero (non quasi tutti zeri, che coinciderebbero ovunque).
     */
    bool CodiceCoincide(long ram, long rom)
    {
        int controllati = 0;
        foreach (var salto in new long[] { 0x800, 0xA00, 0xC00, 0xE00 })
        {
            var r = Leggi(rom + salto, 256);
            if (r == null) continue;
            if (r.Count(b => b != 0) < 64) continue;   // blocco "vuoto": non dice niente
            var m = Leggi(ram + salto, 256);
            if (m == null) return false;
            int uguali = 0;
            for (int j = 0; j < 256; j++) if (m[j] == r[j]) uguali++;
            if (uguali < 240) return false;
            controllati++;
        }
        return controllati >= 1;
    }

    IEnumerable<(long inizio, long dim)> Regioni()
    {
        long indirizzo = 0;
        while (indirizzo < 0x7FFF_FFFF_FFFF)
        {
            if (Win.VirtualQueryEx(maniglia, (IntPtr)indirizzo, out var m, Marshal.SizeOf<Win.MEMORY_BASIC_INFORMATION>()) == 0) break;
            long inizio = (long)m.BaseAddress, dim = (long)m.RegionSize;
            if (dim <= 0) break;
            bool leggibile = m.State == Win.MEM_COMMIT && (m.Protect & Win.PAGE_GUARD) == 0 &&
                             (m.Protect & (Win.PAGE_READONLY | Win.PAGE_READWRITE | Win.PAGE_WRITECOPY |
                                           Win.PAGE_EXECUTE_READ | Win.PAGE_EXECUTE_READWRITE | Win.PAGE_EXECUTE_WRITECOPY)) != 0;
            if (leggibile && m.Type != Win.MEM_IMAGE) yield return (inizio, dim);
            indirizzo = inizio + dim;
        }
    }

    byte[]? Leggi(long indirizzo, int n)
    {
        var buf = new byte[n];
        if (Win.ReadProcessMemory(maniglia, (IntPtr)indirizzo, buf, n, out var letti) && letti == n) return buf;
        return null;
    }

    /** Come Leggi, ma per blocchi grandi: se una pagina non è leggibile la salta (zeri) invece di fallire tutto. */
    byte[]? LeggiAPagine(long indirizzo, int n) => LeggiAPagine(indirizzo, n, out _);

    byte[]? LeggiAPagine(long indirizzo, int n, out int pagineLette)
    {
        var tutto = Leggi(indirizzo, n);
        if (tutto != null) { pagineLette = (n + 4095) / 4096; return tutto; }
        var buf = new byte[n];
        var pagina = new byte[4096];
        pagineLette = 0;
        for (int o = 0; o < n; o += 4096)
        {
            int k = Math.Min(4096, n - o);
            if (Win.ReadProcessMemory(maniglia, (IntPtr)(indirizzo + o), pagina, k, out var letti) && letti == k)
            {
                Array.Copy(pagina, 0, buf, o, k);
                pagineLette++;
            }
        }
        return pagineLette > 0 ? buf : null;
    }

    /** Legge dalla RAM del DS per indirizzo DS (0x02000000…), con i mirror come sul DS. */
    public byte[]? LeggiDs(uint indirizzoDs, int n)
    {
        lock (blocco)
        {
            if (!RamVerificata || n <= 0 || n > DimRam) return null;
            if (indirizzoDs < 0x02000000 || indirizzoDs > 0x02FFFFFF) return null;
            long off = (indirizzoDs - 0x02000000L) & (DimRam - 1);
            if (off + n <= DimRam) return LeggiAPagine(Base + off, n);
            // a cavallo della fine della RAM: due pezzi
            var a = LeggiAPagine(Base + off, (int)(DimRam - off));
            var b = LeggiAPagine(Base, n - (int)(DimRam - off));
            return a == null || b == null ? null : [.. a, .. b];
        }
    }

    public void ScriviStato(Utf8JsonWriter w)
    {
        lock (blocco)
        {
            w.WriteStartObject();
            w.WriteString("app", "BB2 Ponte");
            w.WriteString("versione", Programma.Versione);
            w.WriteBoolean("melonds", Processo != null);
            if (Processo != null)
            {
                w.WriteNumber("pid", Processo.Id);
                w.WriteString("processo", Processo.ProcessName);
            }
            w.WriteBoolean("ram", RamVerificata);
            if (RamVerificata)
            {
                w.WriteString("titolo", Titolo);
                w.WriteString("codice", Codice);
                w.WriteNumber("dimRam", DimRam);
                w.WriteString("modalita", DimRam == 0x400000 ? "DS" : "DSi");
            }
            w.WriteNumber("intestazioni", Candidati);
            w.WriteNumber("cambiAllaScelta", CambiScelta);
            w.WriteStartArray("diagnosi");
            foreach (var d in Diagnosi) w.WriteStringValue(d);
            w.WriteEndArray();
            if (Errore != null) w.WriteString("errore", Errore);
            w.WriteEndObject();
        }
    }
}

/** Un server HTTP minimo (GET/POST/OPTIONS), solo su 127.0.0.1. */
static class Http
{
    // le pagine che possono parlare con il ponte (le altre vengono bloccate dal browser)
    static bool OrigineAmmessa(string o) =>
        o == "https://josh-xvii.duckdns.org" || o == "https://zos-xvii.github.io" ||
        o.StartsWith("http://localhost:") || o.StartsWith("http://127.0.0.1:") || o == "http://localhost" || o == "http://127.0.0.1";

    public static async Task Gestisci(TcpClient client, Sessione s)
    {
        using var _ = client;
        client.NoDelay = true;
        var flusso = client.GetStream();
        try
        {
            var (metodo, percorso, intestazioni, corpo) = await LeggiRichiesta(flusso);
            if (metodo == "") return;
            intestazioni.TryGetValue("origin", out var origine);
            var cors = new StringBuilder();
            if (origine != null && OrigineAmmessa(origine))
            {
                cors.Append($"Access-Control-Allow-Origin: {origine}\r\nVary: Origin\r\n");
                cors.Append("Access-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: content-type\r\n");
                cors.Append("Access-Control-Allow-Private-Network: true\r\nAccess-Control-Max-Age: 600\r\n");
            }
            if (metodo == "OPTIONS") { await Rispondi(flusso, 204, "text/plain", [], cors.ToString()); return; }

            var (via, query) = Dividi(percorso);
            switch (via)
            {
                case "/stato":
                {
                    using var ms = new MemoryStream();
                    using (var w = new Utf8JsonWriter(ms)) s.ScriviStato(w);
                    await Rispondi(flusso, 200, "application/json", ms.ToArray(), cors.ToString());
                    break;
                }
                case "/leggi" when metodo == "GET":
                {
                    uint ind = Convert.ToUInt32(query.GetValueOrDefault("addr", "0"), 16);
                    int n = int.Parse(query.GetValueOrDefault("len", "0"));
                    var dati = s.LeggiDs(ind, n);
                    if (dati == null) await Rispondi(flusso, 409, "text/plain", "RAM non disponibile"u8.ToArray(), cors.ToString());
                    else await Rispondi(flusso, 200, "application/octet-stream", dati, cors.ToString());
                    break;
                }
                case "/leggi" when metodo == "POST":
                {
                    // corpo: [[indirizzo, lunghezza], ...] → i pezzi uno dopo l'altro
                    using var doc = JsonDocument.Parse(corpo);
                    var tutti = new List<byte>();
                    foreach (var el in doc.RootElement.EnumerateArray())
                    {
                        var dati = s.LeggiDs((uint)el[0].GetInt64(), el[1].GetInt32());
                        if (dati == null) { await Rispondi(flusso, 409, "text/plain", "RAM non disponibile"u8.ToArray(), cors.ToString()); return; }
                        tutti.AddRange(dati);
                    }
                    await Rispondi(flusso, 200, "application/octet-stream", tutti.ToArray(), cors.ToString());
                    break;
                }
                default:
                    await Rispondi(flusso, 200, "text/plain; charset=utf-8",
                        Encoding.UTF8.GetBytes($"BB2 Ponte {Programma.Versione}: ok. Apri la pagina di BB2 Tracker. / Open the BB2 Tracker page."), cors.ToString());
                    break;
            }
        }
        catch (Exception)
        {
            // richiesta malformata o connessione chiusa: si ignora
        }
    }

    static (string, Dictionary<string, string>) Dividi(string percorso)
    {
        var q = new Dictionary<string, string>();
        int i = percorso.IndexOf('?');
        if (i < 0) return (percorso, q);
        foreach (var coppia in percorso[(i + 1)..].Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var kv = coppia.Split('=', 2);
            q[Uri.UnescapeDataString(kv[0])] = kv.Length > 1 ? Uri.UnescapeDataString(kv[1]) : "";
        }
        return (percorso[..i], q);
    }

    static async Task<(string, string, Dictionary<string, string>, byte[])> LeggiRichiesta(NetworkStream f)
    {
        var buf = new byte[16384];
        int letti = 0, fineTesta = -1;
        while (fineTesta < 0)
        {
            int n = await f.ReadAsync(buf.AsMemory(letti));
            if (n == 0) return ("", "", [], []);
            letti += n;
            fineTesta = buf.AsSpan(0, letti).IndexOf("\r\n\r\n"u8);
            if (fineTesta < 0 && letti == buf.Length) return ("", "", [], []);
        }
        var righe = Encoding.ASCII.GetString(buf, 0, fineTesta).Split("\r\n");
        var prima = righe[0].Split(' ');
        var intest = new Dictionary<string, string>();
        foreach (var r in righe.Skip(1))
        {
            int k = r.IndexOf(':');
            if (k > 0) intest[r[..k].Trim().ToLowerInvariant()] = r[(k + 1)..].Trim();
        }
        int lung = intest.TryGetValue("content-length", out var cl) ? Math.Min(int.Parse(cl), 1 << 20) : 0;
        var corpo = new byte[lung];
        int giaLetti = Math.Min(lung, letti - fineTesta - 4);
        Array.Copy(buf, fineTesta + 4, corpo, 0, giaLetti);
        while (giaLetti < lung)
        {
            int n = await f.ReadAsync(corpo.AsMemory(giaLetti));
            if (n == 0) break;
            giaLetti += n;
        }
        return (prima[0], prima.Length > 1 ? prima[1] : "/", intest, corpo);
    }

    static async Task Rispondi(NetworkStream f, int codice, string tipo, byte[] corpo, string extra)
    {
        string stato = codice switch { 200 => "OK", 204 => "No Content", 409 => "Conflict", _ => "Error" };
        var testa = $"HTTP/1.1 {codice} {stato}\r\nContent-Type: {tipo}\r\nContent-Length: {corpo.Length}\r\n" +
                    $"Cache-Control: no-store\r\nConnection: close\r\n{extra}\r\n";
        await f.WriteAsync(Encoding.ASCII.GetBytes(testa));
        if (corpo.Length > 0) await f.WriteAsync(corpo);
    }
}

static class Win
{
    public const uint PROCESS_VM_READ = 0x0010, PROCESS_QUERY_INFORMATION = 0x0400;
    public const uint MEM_COMMIT = 0x1000, MEM_IMAGE = 0x1000000;
    public const uint PAGE_READONLY = 0x02, PAGE_READWRITE = 0x04, PAGE_WRITECOPY = 0x08, PAGE_EXECUTE_READ = 0x20,
        PAGE_EXECUTE_READWRITE = 0x40, PAGE_EXECUTE_WRITECOPY = 0x80, PAGE_GUARD = 0x100;

    [StructLayout(LayoutKind.Sequential)]
    public struct MEMORY_BASIC_INFORMATION
    {
        public IntPtr BaseAddress;
        public IntPtr AllocationBase;
        public uint AllocationProtect;
        public ushort PartitionId;
        public IntPtr RegionSize;
        public uint State;
        public uint Protect;
        public uint Type;
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern IntPtr OpenProcess(uint access, bool inherit, int pid);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool ReadProcessMemory(IntPtr process, IntPtr address, byte[] buffer, nint size, out nint read);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern nint VirtualQueryEx(IntPtr process, IntPtr address, out MEMORY_BASIC_INFORMATION info, nint length);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool CloseHandle(IntPtr handle);
}
