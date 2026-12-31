using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

public static class CaspianBuild
{
    const string Folder = "Assets/Generated";
    const string Scene = Folder+"/Port.unity";

    [InitializeOnLoadMethod]
    static void Init()
    {
        if (!Application.isBatchMode)
            EditorApplication.delayCall += () => {
                if (!File.Exists(Scene) && !EditorApplication.isPlayingOrWillChangePlaymode &&
                    !EditorSceneManager.GetActiveScene().isDirty) Prepare();
            };
    }

    [MenuItem("Caspian/Prepare port")]
    public static void Prepare()
    {
        if (!File.Exists("Assets/Resources/Harbor.bytes"))
            throw new FileNotFoundException("Run node Unity/prepare.mjs from the repository root.");
        if (!AssetDatabase.IsValidFolder(Folder)) AssetDatabase.CreateFolder("Assets","Generated");
        var asset = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(Folder+"/HarborURP.asset");
        if (!asset)
        {
            var renderer = ScriptableObject.CreateInstance<UniversalRendererData>();
            renderer.renderingMode = RenderingMode.ForwardPlus;
            AssetDatabase.CreateAsset(renderer,Folder+"/Forward.asset");
            asset = UniversalRenderPipelineAsset.Create(renderer);
            AssetDatabase.CreateAsset(asset,Folder+"/HarborURP.asset");
            asset.shadowDistance = 72;
            asset.msaaSampleCount = 2;
            asset.supportsHDR = true;
            asset.maxAdditionalLightsCount = 8;
            var settings = new SerializedObject(asset);
            settings.FindProperty("m_AdditionalLightsRenderingMode").intValue = 1;
            settings.FindProperty("m_MainLightShadowsSupported").boolValue = true;
            settings.FindProperty("m_SoftShadowsSupported").boolValue = true;
            settings.ApplyModifiedPropertiesWithoutUndo();
            EditorUtility.SetDirty(asset);
        }
        GraphicsSettings.defaultRenderPipeline = asset;
        QualitySettings.renderPipeline = asset;
        QualitySettings.realtimeReflectionProbes = true;
        PlayerSettings.companyName = "Omar Babayev";
        PlayerSettings.productName = "Caspian Run";
        PlayerSettings.bundleVersion = "0.8.0";
        PlayerSettings.colorSpace = ColorSpace.Linear;
        PlayerSettings.defaultScreenWidth = 1280;
        PlayerSettings.defaultScreenHeight = 720;
        PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
        if (!File.Exists(Scene))
        {
            if (!Application.isBatchMode && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            new GameObject("Caspian Run").AddComponent<Caspian.HarborGame>();
            if (!EditorSceneManager.SaveScene(scene,Scene)) throw new IOException("Cannot save port");
        }
        EditorBuildSettings.scenes = new[]{new EditorBuildSettingsScene(Scene,true)};
        AssetDatabase.SaveAssets();
    }

    [MenuItem("Caspian/Build Windows x64")]
    public static void Windows() => BuildWindows("Builds/Win64/CaspianRun.exe");

    public static void Preview() => BuildWindows("Builds/QuayPreview/CaspianRun.exe");

    static void BuildWindows(string output)
    {
        Prepare();
        var report = BuildPipeline.BuildPlayer(new[]{Scene},output,
            BuildTarget.StandaloneWindows64,BuildOptions.None);
        if (report.summary.result!=BuildResult.Succeeded)
            throw new System.Exception("Windows build failed: "+report.summary.result);
    }
}
