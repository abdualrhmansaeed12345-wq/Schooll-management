#if ANDROID
using Android.App;
using Android.Content;
using Android.Content.PM;
using Android.OS;

namespace SchoolManagement.Mobile;

[Service(Exported=false,ForegroundServiceType=ForegroundService.TypeDataSync)]
public sealed class RestoreForeground689 : Service
{
    const string Channel="school_restore689";
    const int Id=68901;
    static bool running;
    internal static void Report(string stage,long bytes,long total)
    {
        var context=Android.App.Application.Context;
        try
        {
            var intent=new Intent(context,typeof(RestoreForeground689)).PutExtra("stage",stage)
                .PutExtra("percent",total>0?(int)(100*bytes/total):-1);
            if(!running && Build.VERSION.SdkInt>=BuildVersionCodes.O)context.StartForegroundService(intent);
            else context.StartService(intent);
            running=true;
        }
        catch(Java.Lang.Exception){running=false;}
    }
    internal static void End()
    {
        running=false;
        var context=Android.App.Application.Context;
        context.StopService(new Intent(context,typeof(RestoreForeground689)));
    }
    public override IBinder? OnBind(Intent? intent)=>null;
    public override StartCommandResult OnStartCommand(Intent? intent,StartCommandFlags flags,int startId)
    {
        var manager=(NotificationManager)GetSystemService(NotificationService)!;
        if(Build.VERSION.SdkInt>=BuildVersionCodes.O)
            manager.CreateNotificationChannel(new NotificationChannel(Channel,"استعادة المدرسة",NotificationImportance.Low));
        var note=Build.VERSION.SdkInt>=BuildVersionCodes.O?new Notification.Builder(this,Channel):new Notification.Builder(this);
        var open=PackageManager?.GetLaunchIntentForPackage(PackageName!);
        if(open!=null){
            open.PutExtra("school.restore.status689",true);
            note.SetContentIntent(PendingIntent.GetActivity(this,Id,open,PendingIntentFlags.Immutable|PendingIntentFlags.UpdateCurrent));
        }
        int percent=intent?.GetIntExtra("percent",-1)??-1;
        var notice=note.SetContentTitle("استعادة نسخة المدرسة").SetContentText(intent?.GetStringExtra("stage"))
            .SetSmallIcon(ApplicationInfo!.Icon).SetOnlyAlertOnce(true).SetOngoing(true)
            .SetProgress(100,System.Math.Max(0,percent),percent<0).Build();
        if(Build.VERSION.SdkInt>=BuildVersionCodes.Q)StartForeground(Id,notice,ForegroundService.TypeDataSync);
        else StartForeground(Id,notice);
        return StartCommandResult.NotSticky;
    }
    public override void OnDestroy(){running=false;StopForeground(StopForegroundFlags.Remove);base.OnDestroy();}
}
#endif
