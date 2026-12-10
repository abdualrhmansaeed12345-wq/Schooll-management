using System;
using Android.Webkit;
using Java.Interop;
using Microsoft.Maui.ApplicationModel;

namespace SchoolManagement.Mobile;

// Commands never navigate the WebView. Only the packaged page can access this host:
// MainPage prevents external documents from replacing it.
public sealed class AppJavascriptBridge : Java.Lang.Object
{
    private readonly Action<string> _dispatch;
    private readonly Func<string, int, int, string> _readStartup;
    private readonly Func<string, int, bool> _completeStartup;
    private readonly Action<string> _failStartup;
    private readonly Func<string,string,string> _readBlob723;
    private readonly Func<string,string,string>? _readPage725;
    private readonly Func<string,string,string>? _canonical725;
    private readonly Func<string,string,string> _hashJson723;
    private readonly Func<string,string,string,bool>? _hashJsonAsync730;
    private readonly Func<string,int,int,string> _textProofBatch724;
    private readonly Func<string,int,int,string> _readStartupSeed724;
    private readonly Func<string,int,bool> _completeStartupSeed724;
    private readonly Action<string> _failStartupSeed724;

    public AppJavascriptBridge(Action<string> dispatch, Func<string, int, int, string> readStartup, Func<string, int, bool> completeStartup, Action<string> failStartup, Func<string,string,string> readBlob723, Func<string,string,string> hashJson723, Func<string,int,int,string> textProofBatch724, Func<string,int,int,string> readStartupSeed724, Func<string,int,bool> completeStartupSeed724, Action<string> failStartupSeed724, Func<string,string,string>? readPage725=null, Func<string,string,string>? canonical725=null, Func<string,string,string,bool>? hashJsonAsync730=null)
    { _dispatch = dispatch; _readStartup = readStartup; _completeStartup = completeStartup; _failStartup = failStartup; _readBlob723=readBlob723; _hashJson723=hashJson723; _textProofBatch724=textProofBatch724; _readStartupSeed724=readStartupSeed724; _completeStartupSeed724=completeStartupSeed724; _failStartupSeed724=failStartupSeed724; _readPage725=readPage725; _canonical725=canonical725; _hashJsonAsync730=hashJsonAsync730; }

    [JavascriptInterface]
    [Export("readStartup403")]
    public string ReadStartup403(string token, int offset, int count) => _readStartup(token, offset, count);

    [JavascriptInterface]
    [Export("completeStartup403")]
    public bool CompleteStartup403(string token, int length) => _completeStartup(token, length);

    [JavascriptInterface]
    [Export("failStartup403")]
    public void FailStartup403(string token) => _failStartup(token);

    [JavascriptInterface]
    [Export("readStartupSeed724")]
    public string ReadStartupSeed724(string token, int offset, int count) => _readStartupSeed724(token, offset, count);

    [JavascriptInterface]
    [Export("completeStartupSeed724")]
    public bool CompleteStartupSeed724(string token, int length) => _completeStartupSeed724(token, length);

    [JavascriptInterface]
    [Export("failStartupSeed724")]
    public void FailStartupSeed724(string token) => _failStartupSeed724(token);

    [JavascriptInterface]
    [Export("readBlob723")]
    public string ReadBlob723(string generation,string sha)
    {
        try{return _readBlob723(generation,sha);}
        catch(Exception error){System.Diagnostics.Trace.WriteLine("Local media read rejected: "+error.GetType().Name);return "";}
    }

    [JavascriptInterface]
    [Export("readPage725")]
    public string ReadPage725(string generation,string sha)
    {
        try{return (_readPage725??throw new System.IO.InvalidDataException("Record pages are unavailable."))(generation,sha);}
        catch(Exception error){System.Diagnostics.Trace.WriteLine("Local record page rejected: "+error.GetType().Name);return "";}
    }

    [JavascriptInterface]
    [Export("canonicalArray725")]
    public string CanonicalArray725(string generation,string request)
    {
        try{return (_canonical725??throw new System.IO.InvalidDataException("Canonical records are unavailable."))(generation,request);}
        catch(Exception error){System.Diagnostics.Trace.WriteLine("Local canonical records rejected: "+error.GetType().Name);return "";}
    }

    [JavascriptInterface]
    [Export("hashJson723")]
    public string HashJson723(string generation,string compactJson)
    {
        try{return _hashJson723(generation,compactJson);}
        catch(Exception error){System.Diagnostics.Trace.WriteLine("Local media digest rejected: "+error.GetType().Name);return "";}
    }

    [JavascriptInterface]
    [Export("hashJsonAsync730")]
    public bool HashJsonAsync730(string generation,string requestId,string compactJson)
    {
        try{return _hashJsonAsync730?.Invoke(generation,requestId,compactJson)==true;}
        catch(Exception error){System.Diagnostics.Trace.WriteLine("Async local digest admission rejected: "+error.GetType().Name);return false;}
    }

    [JavascriptInterface]
    [Export("textProofBatch724")]
    public string TextProofBatch724(string generation,int after,int count)
    {
        try{return _textProofBatch724(generation,after,count);}
        catch(Exception error){System.Diagnostics.Trace.WriteLine("Local media text proof rejected: "+error.GetType().Name);return "";}
    }

    [JavascriptInterface]
    [Export("postMessage")]
    public void PostMessage(string command)
    {
        if (!AppNavigationPolicy.IsAppCommand(command)) return;
        MainThread.BeginInvokeOnMainThread(() => _dispatch(command));
    }
}
