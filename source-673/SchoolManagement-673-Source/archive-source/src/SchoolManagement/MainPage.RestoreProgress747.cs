using System;
using Microsoft.Maui;
using Microsoft.Maui.ApplicationModel;
using Microsoft.Maui.Controls;
using Microsoft.Maui.Graphics;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private sealed class RestoreProgress747 : IDisposable
    {
        private readonly Grid host;
        private readonly Grid overlay;
        private readonly Label phase = new() { FontSize=18, TextColor=Colors.Black };
        private readonly ProgressBar bar = new() { IsVisible=false, AutomationId="restoreReadProgress747" };
        private readonly ActivityIndicator spinner = new() { IsRunning=true, IsVisible=true };
        private readonly Func<bool> current;
        private string lastPhase="";
        private long lastTick;
        private int sequence;
        private bool closed;

        internal RestoreProgress747(Grid host,Func<bool> current)
        {
            this.host=host;
            this.current=current;
            var panel=new VerticalStackLayout
            {
                Padding=20,Spacing=14,BackgroundColor=Colors.White,MaximumWidthRequest=480,
                HorizontalOptions=LayoutOptions.Fill,VerticalOptions=LayoutOptions.Center,
                Children={new Label { Text=SchoolUiLanguage742.Text("استعادة نسخة المدرسة"),FontSize=22,FontAttributes=FontAttributes.Bold,TextColor=Colors.Black },phase,spinner,bar}
            };
            overlay=new Grid { Padding=16,ZIndex=10,BackgroundColor=Color.FromArgb("#DFEDF4F8"),
                FlowDirection=SchoolUiLanguage742.Language=="en"?Microsoft.Maui.FlowDirection.LeftToRight:Microsoft.Maui.FlowDirection.RightToLeft };
            overlay.Children.Add(panel);
            host.Children.Add(overlay);
            Report("قراءة النسخة وفك تشفيرها",0,0);
        }

        // A single restore worker reports bytes. Dispatch at most four ordinary updates per second.
        internal void Report(string message,long completed=0,long total=0)
        {
            var tick=Environment.TickCount64;
            if(message==lastPhase&&tick-lastTick<250&&(total<=0||completed<total))return;
            lastPhase=message;lastTick=tick;
            var update=System.Threading.Interlocked.Increment(ref sequence);
            void Show()
            {
                if(closed||update!=System.Threading.Volatile.Read(ref sequence)||!current())return;
                bool measured=total>0;
                var fraction=measured?Math.Clamp((double)completed/total,0,1):0;
                phase.Text=SchoolUiLanguage742.Text(message)+(measured?$" · {Math.Floor(fraction*100):0}%":"");
                bar.Progress=fraction;bar.IsVisible=measured;
                spinner.IsRunning=!measured;spinner.IsVisible=!measured;
            }
            if(MainThread.IsMainThread)Show();else MainThread.BeginInvokeOnMainThread(Show);
        }

        public void Dispose()
        {
            if(closed)return;
            closed=true;spinner.IsRunning=false;host.Children.Remove(overlay);
        }
    }

    private RestoreProgress747 BeginRestoreProgress747(Func<bool> current)=>new(_root,current);
}
