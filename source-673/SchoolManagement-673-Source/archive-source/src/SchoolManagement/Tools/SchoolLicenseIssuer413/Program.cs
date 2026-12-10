using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

internal static class Program
{
 [STAThread] private static void Main(string[] args)
 {
  if(args.Length==2&&args[0]=="--ui-qa"){
   try{var output=QaOutput497(args[1]);IssuerCore.OwnerIoDisabledForQa497=true;ApplicationConfiguration.Initialize();Application.Run(new IssuerForm(output));}
   catch(Exception error){Console.Error.WriteLine(error.Message);Environment.ExitCode=1;}return;
  }
  if(args.Length>0){try{Command(args);return;}catch(Exception ex){Console.Error.WriteLine(ex.GetType().Name+": "+ex.Message);Environment.ExitCode=1;return;}}
  ApplicationConfiguration.Initialize();Application.Run(new IssuerForm());
 }
 private static string QaOutput497(string value)
 {
  var area=Path.GetFullPath(Environment.GetEnvironmentVariable("SCHOOL_OWNER_QA_ROOT497")??throw new InvalidOperationException("Set the in-project owner QA area explicitly."));
  var project=Path.GetFullPath(Path.Combine(area,"../../.."));
  if(!File.Exists(Path.Combine(project,"SchoolManagement.Mobile.csproj"))||!area.Equals(Path.Combine(project,"artifacts","Update497","OwnerTools497"),StringComparison.OrdinalIgnoreCase))throw new InvalidOperationException("Owner QA fixtures must stay inside the project.");
  var output=Path.GetFullPath(value);var allowed=Path.Combine(area,"Qa")+Path.DirectorySeparatorChar;
  if(!output.StartsWith(allowed,StringComparison.OrdinalIgnoreCase)||!Path.GetExtension(output).Equals(".png",StringComparison.OrdinalIgnoreCase))throw new InvalidOperationException("Use an owner QA PNG path inside the project.");
  for(var cursor=Path.GetDirectoryName(output);cursor is not null;cursor=Path.GetDirectoryName(cursor))if((File.Exists(cursor)||Directory.Exists(cursor))&&(File.GetAttributes(cursor)&FileAttributes.ReparsePoint)!=0)throw new IOException("Linked QA paths are refused.");
  return output;
 }
 private static void Command(string[] args)
 {
  if(args.Length==2&&args[0]=="--initialize"){
   IssuerCore.Initialize(Path.GetFullPath(args[1]));Console.WriteLine(JsonSerializer.Serialize(new{initialized=true,publicKeyFile=Path.GetFullPath(args[1]),privateKeyPrinted=false,protection="Windows CurrentUser DPAPI"}));return;
  }
  if(args.Length==2&&args[0]=="--test-fixture"){
   var path=Path.GetFullPath(args[1]);if(File.Exists(path))throw new IOException("Fixture output already exists.");
   var request=new SchoolRequest("SCH-SIGNTESTAA","Synthetic signing test","TEST-DEVICE-413","");var code=IssuerCore.Issue(request,DateTimeOffset.UtcNow.AddDays(1),record:false);var parts=code.Split('.');using var key=IssuerCore.OpenKey();
   var valid=key.VerifyData(IssuerCore.FromB64(parts[1]),IssuerCore.FromB64(parts[2]),HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);if(!valid)throw new CryptographicException("Signing self-test failed.");
   var damaged=IssuerCore.FromB64(parts[1]);damaged[damaged.Length/2]^=1;if(key.VerifyData(damaged,IssuerCore.FromB64(parts[2]),HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1))throw new CryptographicException("Tampering accepted.");
   var expiryRejected=false;try{IssuerCore.Issue(request,DateTimeOffset.UtcNow.AddSeconds(-1));}catch(InvalidOperationException){expiryRejected=true;}if(!expiryRejected)throw new InvalidOperationException("Expired licence was accepted.");
   File.WriteAllText(path,JsonSerializer.Serialize(new{syntheticOnly=true,code,publicKey=IssuerCore.Public(key)},new JsonSerializerOptions{WriteIndented=true}),new UTF8Encoding(false));
   Console.WriteLine(JsonSerializer.Serialize(new{signed=true,signatureVerified=true,tamperingRejected=true,expiredIssueRejected=true,syntheticOnly=true,privateKeyPrinted=false}));return;
  }
  throw new ArgumentException("Supported setup commands: --initialize <public-output.json>, --test-fixture <new-fixture.json>.");
 }
}
internal sealed class IssuerForm:Form
{
 private readonly string? qaOutput;
 private readonly TextBox request=new(){Multiline=true,ScrollBars=ScrollBars.Vertical,Dock=DockStyle.Fill,RightToLeft=RightToLeft.No,MaxLength=20000};
 private readonly TextBox result=new(){Multiline=true,ReadOnly=true,ScrollBars=ScrollBars.Vertical,Dock=DockStyle.Fill,RightToLeft=RightToLeft.No};
 private readonly Label identity=new(){AutoSize=true,Dock=DockStyle.Fill,Text="ألصق رمز طلب المدرسة ثم اضغط قراءة الطلب."};
 private readonly Label status=new(){AutoSize=true,Dock=DockStyle.Fill};
 private readonly CheckBox permanent=new(){Text="تفعيل دائم دون تاريخ انتهاء",AutoSize=true};
 private readonly DateTimePicker expiry=new(){Format=DateTimePickerFormat.Short,Value=DateTime.Today.AddYears(1),MinDate=DateTime.Today.AddDays(1),Width=160};
 internal IssuerForm(string? qaOutput=null){
  this.qaOutput=qaOutput;
  Text="مالك النظام — اشتراك المدرسة وسجل التفعيل 497";Width=860;Height=800;MinimumSize=new Size(650,700);StartPosition=FormStartPosition.CenterScreen;RightToLeft=RightToLeft.Yes;RightToLeftLayout=true;Font=new Font("Segoe UI",11);AutoScaleMode=AutoScaleMode.Dpi;
  var layout=new TableLayoutPanel{Dock=DockStyle.Fill,AutoScroll=true,Padding=new Padding(20),ColumnCount=1,RowCount=10};Controls.Add(layout);
  foreach(var h in new[]{48,32,125,45,45,45,32,135,45,55})layout.RowStyles.Add(new RowStyle(SizeType.Absolute,h));
  layout.Controls.Add(new Label{Text="للمالك فقط. لا ترسل هذه الأداة أو مفتاح التوقيع إلى عملاء المدارس.",AutoSize=true,Dock=DockStyle.Fill,ForeColor=Color.DarkRed},0,0);
  layout.Controls.Add(new Label{Text="1. رمز طلب العميل الذي يبدأ SREQ1",AutoSize=true},0,1);layout.Controls.Add(request,0,2);layout.Controls.Add(identity,0,3);
  var dates=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.RightToLeft};dates.Controls.Add(new Label{Text="ينتهي في:",AutoSize=true,Padding=new Padding(0,5,0,0)});dates.Controls.Add(expiry);dates.Controls.Add(permanent);layout.Controls.Add(dates,0,4);permanent.CheckedChanged+=(_,_)=>expiry.Enabled=!permanent.Checked;
  var actions=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.RightToLeft};var read=new Button{Text="قراءة الطلب",AutoSize=true};var issue=new Button{Text="توليد كود التفعيل",AutoSize=true};actions.Controls.Add(read);actions.Controls.Add(issue);layout.Controls.Add(actions,0,5);
  read.Click+=(_,_)=>Try(()=>{var r=IssuerCore.Parse(request.Text);identity.Text=r.SchoolName+" — "+r.SchoolId;result.Clear();status.Text="التفعيل سيخص رمز المدرسة، وليس جهازاً واحداً.";});
  issue.Click+=(_,_)=>Try(()=>{
   if(qaOutput is not null)throw new InvalidOperationException("لا يصدر فحص الواجهة اشتراكات ولا يفتح مفتاح المالك.");
   var r=IssuerCore.Parse(request.Text);identity.Text=r.SchoolName+" — "+r.SchoolId;DateTimeOffset? until=permanent.Checked?null:new DateTimeOffset(expiry.Value.Date.AddDays(1).AddTicks(-1)).ToUniversalTime();
   if(MessageBox.Show(this,"إصدار تفعيل للمدرسة:\n"+r.SchoolName+"\n"+r.SchoolId+"\n"+(until.HasValue?"حتى "+expiry.Value.ToString("yyyy-MM-dd"):"تفعيل دائم")+"؟","اعتماد إصدار الرمز",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
   result.Text=IssuerCore.Issue(r,until);status.Text="انسخ الكود وأرسله للعميل. يُدخل الكود في شاشة تفعيل المدرسة، ويصلح لأجهزتها ذات الرمز نفسه.";
  });
  layout.Controls.Add(new Label{Text="2. كود التفعيل الموقّع — يبدأ SCHL1",AutoSize=true},0,6);layout.Controls.Add(result,0,7);
  var output=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.RightToLeft};var copy=new Button{Text="نسخ الكود",AutoSize=true};var save=new Button{Text="حفظ الكود في ملف",AutoSize=true};output.Controls.Add(copy);output.Controls.Add(save);layout.Controls.Add(output,0,8);
  copy.Click+=(_,_)=>Try(()=>{if(result.Text.Length==0)throw new InvalidOperationException("ولّد الكود أولاً.");Clipboard.SetText(result.Text);status.Text="تم نسخ الكود. لا ترسل مفتاح المالك.";});
  save.Click+=(_,_)=>Try(()=>{if(result.Text.Length==0)throw new InvalidOperationException("ولّد الكود أولاً.");using var dialog=new SaveFileDialog{Filter="Activation code (*.txt)|*.txt",FileName="School-Activation.txt",OverwritePrompt=true};if(dialog.ShowDialog(this)==DialogResult.OK)File.WriteAllText(dialog.FileName,result.Text,new UTF8Encoding(false));});layout.Controls.Add(status,0,9);
  var ownerTools=new FlowLayoutPanel{Dock=DockStyle.Bottom,Height=85,Padding=new Padding(12),FlowDirection=FlowDirection.RightToLeft};var history=new Button{Text="سجل التفعيل والأجهزة",AutoSize=true};var transfer=new Button{Text="نقل المفتاح المشفر للجوال",AutoSize=true};var importOwner=new Button{Text="استيراد مفتاح المالك",AutoSize=true};ownerTools.Controls.Add(history);ownerTools.Controls.Add(transfer);ownerTools.Controls.Add(importOwner);Controls.Add(ownerTools);ownerTools.BringToFront();
  history.Click+=(_,_)=>Try(()=>{if(qaOutput is not null)throw new InvalidOperationException("سجل المالك معطل في المعاينة.");using var dialog=new OwnerRegistryForm420();dialog.ShowDialog(this);});
  transfer.Click+=(_,_)=>Try(()=>{if(qaOutput is not null)throw new InvalidOperationException("نقل المفتاح معطل في المعاينة.");OwnerRegistryForm420.ExportKey(this);});
  importOwner.Click+=(_,_)=>Try(()=>{if(qaOutput is not null)throw new InvalidOperationException("استيراد المفتاح معطل في المعاينة.");OwnerRegistryForm420.ImportKey(this);issue.Enabled=File.Exists(IssuerCore.PrivateFile);status.Text=issue.Enabled?"مفتاح المالك المعتمد متاح للإصدار.":"لم يُستورد مفتاح.";});
  if(qaOutput is not null){issue.Enabled=history.Enabled=transfer.Enabled=importOwner.Enabled=false;}
  Shown+=(_,_)=>{if(qaOutput is not null){BeginInvoke(()=>RenderQa497(issue,history,transfer,importOwner));return;}if(!File.Exists(IssuerCore.PrivateFile)){issue.Enabled=false;status.Text="مفتاح المالك المحمي غير موجود في حساب Windows الحالي. لا يمكن إصدار رموز على هذا الحساب دون استعادته.";}else status.Text="المفتاح الخاص محفوظ ومشفر في ملف مستخدم Windows؛ لا يوجد داخل برنامج المدرسة.";};
 }
 private void RenderQa497(params Button[] privileged)
 {
  try{
   if(qaOutput is null||privileged.Any(button=>button.Enabled))throw new InvalidOperationException("QA privileged actions must remain disabled.");
   var encoded=IssuerCore.B64(JsonSerializer.SerializeToUtf8Bytes(new{v=1,s="SCH-QATESTAB",n="مدرسة اختبار اصطناعية497",d="QA-DEVICE-497"}));
   var head="SREQ1."+encoded;uint checksum=0x811c9dc5;foreach(var character in head)checksum=unchecked((checksum^character)*0x01000193);
   request.Text=head+"."+checksum.ToString("x8");var parsed=IssuerCore.Parse(request.Text);
   if(parsed.SchoolId!="SCH-QATESTAB"||parsed.DeviceCode!="QA-DEVICE-497")throw new InvalidOperationException("Synthetic request parsing failed.");
   identity.Text=parsed.SchoolName+" — "+parsed.SchoolId;result.Clear();status.Text="معاينة اصطناعية فقط؛ لم يُفتح مفتاح أو سجل، ولم يصدر كود تفعيل.";
   Directory.CreateDirectory(Path.GetDirectoryName(qaOutput)!);var images=new List<string>();
   foreach(var variant in new[]{"month1","month2","permanent"}){
    permanent.Checked=variant=="permanent";if(!permanent.Checked)expiry.Value=DateTime.Today.AddMonths(variant=="month1"?1:2);
    PerformLayout();Refresh();var image=Path.Combine(Path.GetDirectoryName(qaOutput)!,Path.GetFileNameWithoutExtension(qaOutput)+"-"+variant+".png");
    using(var bitmap=new Bitmap(Width,Height))using(var stream=new FileStream(image,FileMode.CreateNew,FileAccess.Write,FileShare.None)){DrawToBitmap(bitmap,new Rectangle(0,0,Width,Height));bitmap.Save(stream,System.Drawing.Imaging.ImageFormat.Png);}images.Add(image);
   }
   var report=Path.ChangeExtension(qaOutput,".json");using var output=new FileStream(report,FileMode.CreateNew,FileAccess.Write,FileShare.None);
   JsonSerializer.Serialize(output,new{ok=true,syntheticOnly=true,ownerKeyLoaded=false,ownerRegistryRead=false,ownerRegistryCreated=false,permitsIssued=false,privilegedActionsDisabled=true,requestPrefix="SREQ1",grantPrefix="SCHL1",images});
  }catch(Exception error){Console.Error.WriteLine(error.Message);Environment.ExitCode=1;}
  finally{Close();}
 }
 private void Try(Action action){try{action();}catch(Exception ex){status.Text=ex.Message;MessageBox.Show(this,ex.Message,"تعذر إكمال العملية",MessageBoxButtons.OK,MessageBoxIcon.Warning);}}
}
