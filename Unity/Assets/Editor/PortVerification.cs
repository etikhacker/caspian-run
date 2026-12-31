using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

[InitializeOnLoad]
public static class PortVerification
{
    static PortVerification()
    {
        EditorApplication.playModeStateChanged += OnState;
    }

    [MenuItem("Caspian/Test and build Windows %&t")]
    public static void Verify()
    {
        if (EditorApplication.isPlayingOrWillChangePlaymode || EditorApplication.isCompiling) return;
        if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
        Directory.CreateDirectory("Builds");
        CaspianBuild.Prepare();
        EditorSceneManager.OpenScene("Assets/Generated/Port.unity");
        SessionState.SetBool("Caspian.Test",true);
        SessionState.SetBool("Caspian.Pass",false);
        Debug.Log("Caspian QA entering play mode");
        EditorApplication.isPlaying = true;
    }

    static void OnState(PlayModeStateChange state)
    {
        if (state != PlayModeStateChange.EnteredEditMode || !SessionState.GetBool("Caspian.Test",false)) return;
        SessionState.EraseBool("Caspian.Test");
        if (!SessionState.GetBool("Caspian.Pass",false))
        {
            Debug.LogError("Caspian QA failed or interrupted");
            return;
        }
        Debug.Log("Caspian QA passed. Building Windows.");
        EditorApplication.delayCall += CaspianBuild.Windows;
    }
}
