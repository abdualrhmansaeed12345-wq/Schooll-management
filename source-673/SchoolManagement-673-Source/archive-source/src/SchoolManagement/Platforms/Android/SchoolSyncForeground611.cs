#if ANDROID
using System;
using Android.App;
using Android.Content;
using Android.Content.PM;
using Android.OS;
using System.Threading;
using System.Threading.Tasks;
namespace SchoolManagement.Mobile;

// A bounded, visible data-sync service. It owns no credentials, database or HTTP
// requests; the existing authenticated transport and durable outbox remain authoritative.
[Service(Name="com.alhumairi.schoolmanagement.SchoolSyncForeground611",Exported=false,ForegroundServiceType=ForegroundService.TypeDataSync)]
public sealed class SchoolSyncForeground611 : Service
{
    private const string Channel="school_sync_active611";
    private const int NoticeId=61101;
    private CancellationTokenSource? _lifetime;
    private PowerManager.WakeLock? _wake;
    public override IBinder? OnBind(Intent? intent)=>null;
    public override StartCommandResult OnStartCommand(Intent? intent,StartCommandFlags flags,int startId)
    {
        try
        {
            var manager=(NotificationManager)GetSystemService(NotificationService)!;
            if(Build.VERSION.SdkInt>=BuildVersionCodes.O)
                manager.CreateNotificationChannel(new NotificationChannel(Channel,"مزامنة بيانات المدرسة",NotificationImportance.Low));
            var builder=Build.VERSION.SdkInt>=BuildVersionCodes.O?new Notification.Builder(this,Channel):new Notification.Builder(this);
            var launch=PackageManager?.GetLaunchIntentForPackage(PackageName!);
            if(launch is not null)
                builder.SetContentIntent(PendingIntent.GetActivity(this,611,launch,PendingIntentFlags.Immutable|PendingIntentFlags.UpdateCurrent));
            var notification=builder.SetSmallIcon(Android.Resource.Drawable.StatNotifySync).SetContentTitle("مزامنة المدرسة")
                .SetContentText("تنزيل أو إرسال البيانات جارٍ؛ يمكنك استخدام التطبيقات الأخرى").SetOngoing(true).SetOnlyAlertOnce(true).Build();
            if(Build.VERSION.SdkInt>=BuildVersionCodes.Q)StartForeground(NoticeId,notification,ForegroundService.TypeDataSync);
            else StartForeground(NoticeId,notification);
            if(_lifetime is null)
            {
                _lifetime=new CancellationTokenSource();
                var power=(PowerManager?)GetSystemService(PowerService);
                _wake=power?.NewWakeLock(WakeLockFlags.Partial,"SchoolManagement:Sync611");
                _wake?.SetReferenceCounted(false);
                _wake?.Acquire(20*60*1000L);
                _=ExpireAsync(_lifetime.Token);
            }
        }
        catch(System.Exception ex){System.Diagnostics.Trace.WriteLine("Foreground sync unavailable: "+ex.GetType().Name);StopSelf();}
        return StartCommandResult.NotSticky;
    }
    private async Task ExpireAsync(CancellationToken token)
    {
        try{await Task.Delay(System.TimeSpan.FromMinutes(20),token);if(!token.IsCancellationRequested)StopSelf();}
        catch(System.OperationCanceledException){}
    }
    public override void OnDestroy()
    {
        _lifetime?.Cancel();_lifetime?.Dispose();_lifetime=null;
        try{if(_wake?.IsHeld==true)_wake.Release();}catch(System.Exception){}
        _wake?.Dispose();_wake=null;
        StopForeground(StopForegroundFlags.Remove);
        base.OnDestroy();
    }
}
#endif
