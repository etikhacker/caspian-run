using System;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Windows.Forms;

[assembly: AssemblyTitle("Caspian Run")]
[assembly: AssemblyProduct("Caspian Run")]
[assembly: AssemblyCompany("Caspian Solo")]
[assembly: AssemblyDescription("Caspian GT - Night harbor courier")]

internal static class Program
{
    internal static bool Test;
    internal static string Data;
    internal static int Result = 1;

    internal static byte[] Read(string name)
    {
        using (Stream input = typeof(Program).Assembly.GetManifestResourceStream(name))
        using (var output = new MemoryStream()) {
            if (input == null) throw new FileNotFoundException(name);
            input.CopyTo(output);
            return output.ToArray();
        }
    }

    static Assembly Resolve(object sender, ResolveEventArgs args)
    {
        string name = new AssemblyName(args.Name).Name;
        if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms") return null;
        return Assembly.Load(Read(name + ".dll"));
    }

    static void InstallResource(string file)
    {
        byte[] bytes = Read(file);
        string path = Path.Combine(Data, file);
        if (File.Exists(path) && System.Linq.Enumerable.SequenceEqual(File.ReadAllBytes(path), bytes)) return;
        using (var stream = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            stream.Write(bytes, 0, bytes.Length);
    }

    internal static void Fail(Exception error)
    {
        Result = 1;
        if (Test) File.WriteAllText("smoke-error.txt", error.ToString());
        else MessageBox.Show("Could not start Caspian Run. Check the Microsoft Edge WebView2 Runtime and graphics drivers.\n\n" +
            error.GetBaseException().Message, "Caspian Run", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }

    [STAThread]
    static int Main(string[] args)
    {
        Test = args.Length == 1 && args[0] == "--smoke-test";
        try {
            AppDomain.CurrentDomain.AssemblyResolve += Resolve;
            string root = Test ? Environment.CurrentDirectory :
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            Data = Path.Combine(root, "CaspianSolo", "CaspianRun", "sdk-1.0.4443.33");
            Directory.CreateDirectory(Data);
            InstallResource("WebView2Loader.dll");
            InstallResource("LICENSE.txt");
            InstallResource("NOTICE.txt");
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Start();
        } catch (Exception error) { Fail(error); }
        return Result;
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Start()
    {
        using (var window = new GameWindow()) Application.Run(window);
    }
}
