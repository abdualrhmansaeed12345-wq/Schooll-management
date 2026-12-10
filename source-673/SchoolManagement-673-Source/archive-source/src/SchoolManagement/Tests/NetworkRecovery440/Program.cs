using System.Reflection;
using System.Text.Json;
using SchoolManagement.Mobile;
#if WINDOWS
using Windows.Devices.WiFiDirect;
#endif
#if ANDROID
using Android.Net;
using System.Net;
using System.Net.Sockets;
#endif

var checks = new List<string>();
void Check(bool value, string name) { if(!value)throw new Exception(name); checks.Add(name); }
async Task Until(Func<bool> condition)
{
    using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(3));
    while(!condition()) await Task.Delay(10,deadline.Token);
}
#if WINDOWS
const string school="SCH-SYNTHETIC";
await SchoolLanNetwork435.StartAsync(school,"DIRECT-Synthetic","SyntheticKey440");
Check(WiFiDirectConnectionListener.Current is not null,"publisher owns incoming legacy connection listener");
var listener=WiFiDirectConnectionListener.Current!;
var peers = (System.Collections.IDictionary)typeof(SchoolLanNetwork435).GetField("Peers",BindingFlags.Static|BindingFlags.NonPublic)!.GetValue(null)!;
var first = new WiFiDirectDevice("synthetic-first");
WiFiDirectDevice.Factory = _ => Task.FromResult<WiFiDirectDevice?>(first);
var request=listener.Request(first.DeviceId);
await Until(()=>request.Disposed);
Check(!first.Disposed && peers.Count==1 && first.Subscribers==1,"accepted phone device stays retained after request and event complete");
Check(!WiFiDirectDevice.WrongThread,"Windows accepts peer on UI thread");
await SchoolLanNetwork435.StartAsync(school,"DIRECT-Synthetic","");
await SchoolLanNetwork435.StatusAsync(school);
Check(WiFiDirectAdvertisementPublisher.Starts==1 && !first.Disposed,"repeat start and tab status keep radio and peer connected");
var denied=false;try{await SchoolLanNetwork435.StartAsync(school,"Changed-Network","SyntheticKey441");}catch(InvalidOperationException){denied=true;}
Check(denied && !first.Disposed,"changing active network settings refuses without dropping clients");
var second = new WiFiDirectDevice("synthetic-second");
WiFiDirectDevice.Factory = _ => Task.FromResult<WiFiDirectDevice?>(second);
request=listener.Request(second.DeviceId); await Until(()=>request.Disposed);
Check(peers.Count==2 && !first.Disposed && !second.Disposed,"multiple phone connections remain retained independently");
request=listener.Request(second.DeviceId); await Until(()=>request.Disposed);
Check(peers.Count==2 && second.Subscribers==1,"repeat peer callback does not multiply handlers or close same object");
first.Disconnect(); await Until(()=>first.Disposed);
Check(peers.Count==1 && !second.Disposed && WiFiDirectAdvertisementPublisher.Stops==0,"one disconnected peer cleanup preserves other phones and publisher");
var delayed = new TaskCompletionSource<WiFiDirectDevice?>(TaskCreationOptions.RunContinuationsAsynchronously);
WiFiDirectDevice.Factory = _ => delayed.Task;
var stale=listener.Request("synthetic-delayed");
await SchoolLanNetwork435.StopAsync(school);
await SchoolLanNetwork435.StartAsync(school,"DIRECT-Synthetic","");
var lateDevice = new WiFiDirectDevice("synthetic-delayed");delayed.SetResult(lateDevice);
await Until(()=>stale.Disposed);
Check(lateDevice.Disposed && second.Disposed && peers.Count==0,"stop then restart rejects completion belonging to old listener");
WiFiDirectDevice.Factory = _ => Task.FromException<WiFiDirectDevice?>(new IOException("synthetic device unavailable"));
request=WiFiDirectConnectionListener.Current!.Request("synthetic-failing");await Until(()=>request.Disposed);
Check(peers.Count==0 && JsonSerializer.Serialize(await SchoolLanNetwork435.StatusAsync(school)).Contains("\"running\":true"),"peer acceptance failure does not stop school network");
await SchoolLanNetwork435.StopAsync(school);
Check(peers.Count==0,"explicit stop releases all retained peer connections");
#endif

var page = new MainPage();
await Task.WhenAll(page.NotifyNetworkChanged436Async(),page.NotifyNetworkChanged436Async(),page.NotifyNetworkChanged436Async());
Check(page._webView.Calls==1,"burst network changes coalesce into one existing sync-engine wake");
var pending=page.NotifyNetworkChanged436Async();page._workspaceEpoch++;await pending;
Check(page._webView.Calls==1,"pending network wake cannot enter another school workspace");
page._demoWorkspace=true;await page.NotifyNetworkChanged436Async();page._demoWorkspace=false;
Check(page._webView.Calls==1,"network event cannot start demo-workspace sync");
pending=page.NotifyNetworkChanged436Async();page.CancelNetworkWake436();await pending;
var invalidations=HybridHttpTransport435.Invalidations;
await page.NotifyNetworkChanged436Async();
Check(page._webView.Calls==1 && HybridHttpTransport435.Invalidations==invalidations,"destroyed window rejects queued and future network wakeups");

#if ANDROID
var manager=ConnectivityManager.Current;
var wifiPage=new MainPage();wifiPage.StartNetworkObservation440();wifiPage.StartNetworkObservation440();
Check(manager.Registered==1 && manager.Request?.Transport==TransportType.Wifi,"one Wi-Fi-specific observer per page independent of default mobile network");
var callback=manager.Callback!;var wifi=new Network();
callback.OnAvailable(wifi);callback.OnLinkPropertiesChanged(wifi,new());
await Until(()=>wifiPage._webView.Calls==1);
Check(wifiPage._webView.Calls==1,"offline Wi-Fi availability and link-property burst wakes once");
callback.OnLost(wifi);await Until(()=>wifiPage._webView.Calls==2);
Check(wifiPage._webView.Calls==2,"Wi-Fi loss wakes routing even when default cellular network never changes");
wifiPage.CancelNetworkWake436();wifiPage.CancelNetworkWake436();
callback.OnAvailable(wifi);await Task.Delay(450);
Check(manager.Unregistered==1 && wifiPage._webView.Calls==2,"destroyed page detaches Wi-Fi callback exactly once and ignores queued events");
wifiPage.StartNetworkObservation440();
Check(manager.Registered==1,"destroyed page cannot recreate a network observer");
using var socket = new Socket(AddressFamily.InterNetwork,SocketType.Stream,ProtocolType.Tcp);
var rejected=false;try{SchoolLanSocket435.BindWifi(socket,IPAddress.Parse("192.168.50.1"));}catch(IOException){rejected=true;}
Check(rejected,"missing school Wi-Fi fails without trying mobile or another network");
var wrongSubnet=new Network();wrongSubnet.Link.LinkAddresses.Add(new(){Address=new(){HostAddress="192.168.80.12"},PrefixLength=24});manager.Networks=new[]{wrongSubnet};
rejected=false;try{SchoolLanSocket435.BindWifi(socket,IPAddress.Parse("192.168.50.1"));}catch(IOException){rejected=true;}
Check(rejected,"different Wi-Fi subnet cannot carry paired school credentials");
#endif

Console.WriteLine(JsonSerializer.Serialize(new { checksPassed=checks.Count, checks, sourceLifecycleExecuted=true, apiDoubles=true, radioStarted=false, physicalPhoneTested=false, schoolDataTouched=false }));
