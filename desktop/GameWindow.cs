using System;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class GameWindow : Form
{
    const string Origin = "https://caspian.invalid/";
    const string Policy = "default-src 'self'; connect-src 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'";
    readonly WebView2 view = new WebView2();
    readonly Timer timeout = new Timer { Interval = 45000 };
    Rectangle savedBounds;
    FormWindowState savedState;

    public GameWindow()
    {
        Text = "Caspian Run   |   F11  Full screen";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(720, 460);
        var area = Screen.PrimaryScreen.WorkingArea;
        ClientSize = new Size(Math.Min(1280, area.Width - 50), Math.Min(720, area.Height - 80));
        BackColor = Color.FromArgb(7, 20, 32);
        view.DefaultBackgroundColor = BackColor;
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        Shown += LoadGame;
        timeout.Tick += delegate { StopWith(new TimeoutException("Game startup timed out.")); };
        FormClosed += delegate { timeout.Dispose(); };
    }

    void StopWith(Exception error)
    {
        if (IsDisposed) return;
        timeout.Stop();
        Program.Fail(error);
        Close();
    }

    async void LoadGame(object sender, EventArgs args)
    {
        try {
            timeout.Start();
            CoreWebView2Environment.SetLoaderDllFolderPath(Program.Data);
            var folder = Path.Combine(Directory.GetParent(Program.Data).FullName, "Profile");
            var env = await CoreWebView2Environment.CreateAsync(null, folder);
            if (IsDisposed) return;
            await view.EnsureCoreWebView2Async(env);
            if (IsDisposed) return;
            var core = view.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.NewWindowRequested += (s, e) => e.Handled = true;
            core.PermissionRequested += (s, e) => e.State = CoreWebView2PermissionState.Deny;
            core.NavigationStarting += (s, e) => e.Cancel = e.Uri != Origin;
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += Serve;
            core.WebMessageReceived += (s, e) => {
                if (e.Source == Origin && e.WebMessageAsJson == "\"fullscreen\"") ToggleFullScreen();
            };
            await core.AddScriptToExecuteOnDocumentCreatedAsync(
                "addEventListener('keydown',e=>{if(e.code==='F11'){e.preventDefault();if(!e.repeat)chrome.webview.postMessage('fullscreen')}})");
            core.NavigationCompleted += Loaded;
            core.Navigate(Origin);
        } catch (Exception ex) { StopWith(ex); }
    }

    void Serve(object sender, CoreWebView2WebResourceRequestedEventArgs args)
    {
        var env = view.CoreWebView2.Environment;
        var request = args.Request;
        string file = "";
        if (request.Method == "GET" && request.Uri.StartsWith(Origin, StringComparison.Ordinal)) {
            file = request.Uri.Substring(Origin.Length).Split('?', '#')[0];
            if (file.Length == 0) file = "index.html";
        }
        var key = "game/" + file;
        if (typeof(GameWindow).Assembly.GetManifestResourceInfo(key) == null) {
            args.Response = env.CreateWebResourceResponse(null, 404, "Not Found", "");
            return;
        }
        string type = file.EndsWith(".js") ? "text/javascript" : file.EndsWith(".css") ? "text/css" :
            file.EndsWith(".mp3") ? "audio/mpeg" : file.EndsWith(".gz") ? "application/octet-stream" : "text/html";
        args.Response = env.CreateWebResourceResponse(new MemoryStream(Program.Read(key)), 200, "OK",
            "Content-Type: " + type + "\r\nContent-Security-Policy: " + Policy +
            "\r\nX-Content-Type-Options: nosniff\r\nCache-Control: no-store");
    }

    async void Loaded(object sender, CoreWebView2NavigationCompletedEventArgs args)
    {
        try {
            if (!args.IsSuccess) throw new IOException(args.WebErrorStatus.ToString());
            view.Focus();
            if (Program.Test) await Smoke();
            if (IsDisposed) return;
            timeout.Stop();
            Program.Result = 0;
            if (Program.Test) Close();
        } catch (Exception ex) { StopWith(ex); }
    }

    async Task Smoke()
    {
        var core = view.CoreWebView2;
        await Task.Delay(1000);
        string state = await core.ExecuteScriptAsync(
            "[document.querySelector('#go').disabled,document.querySelector('#error').hidden,document.querySelector('#world').width]");
        File.WriteAllText("startup.json", state ?? "null");
        if (await core.ExecuteScriptAsync("!document.querySelector('#go').disabled && document.querySelector('#world').width>300") != "true")
            throw new Exception("Menu not ready: " + state);
        using (var png = File.Create("preview.png"))
            await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, png);
        await core.ExecuteScriptAsync("document.querySelector('#sound').click();document.querySelector('#go').click();window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))");
        await Task.Delay(1400);
        string ok = await core.ExecuteScriptAsync("!document.querySelector('#hud').hidden && Number(document.querySelector('#speed').textContent)>0");
        if (ok != "true") throw new Exception("Free driving test failed");
        using (var png = File.Create("drive.png"))
            await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, png);
        await core.ExecuteScriptAsync("for(const code of ['KeyD','Space'])window.dispatchEvent(new KeyboardEvent('keydown',{code}))");
        await Task.Delay(360);
        string drift = await core.ExecuteScriptAsync("document.querySelector('#drift').textContent");
        File.WriteAllText("drift.json", drift);
        if (!drift.Contains("DRIFT")) throw new Exception("Drift test failed: " + drift);
        await core.ExecuteScriptAsync("for(const code of ['KeyD','Space'])window.dispatchEvent(new KeyboardEvent('keyup',{code}))");
        using (var png = File.Create("corner.png"))
            await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, png);
        await core.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP'}))");
        if (await core.ExecuteScriptAsync("document.querySelector('#go').textContent === 'Resume'") != "true")
            throw new Exception("Pause failed");
        for (int i = 0; i < 2; i++) {
            await core.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{code:'F11'}))");
            await Task.Delay(350);
            if ((FormBorderStyle == FormBorderStyle.None) != (i == 0))
                throw new Exception("Fullscreen toggle failed");
        }
    }

    void ToggleFullScreen()
    {
        if (FormBorderStyle != FormBorderStyle.None) {
            savedState = WindowState;
            var display = Screen.FromControl(this);
            WindowState = FormWindowState.Normal;
            savedBounds = Bounds;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = display.Bounds;
        } else {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = savedBounds;
            WindowState = savedState;
        }
        view.Focus();
    }
}
