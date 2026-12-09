using SchoolActivation.Owner;
using System.Text;
using System.Text.Json;

internal sealed class OwnerRegistryForm420:Form
{
    private readonly OwnerRegistry420 registry=new(IssuerCore.PrivateDirectory);
    private readonly ListBox list=new(){Dock=DockStyle.Fill,HorizontalScrollbar=true};
    private IReadOnlyList<IssuedGrant420> records=[];
    public OwnerRegistryForm420()
    {
        Text="سجل الأكواد والأجهزة — محفوظ على هذا الكمبيوتر";Width=950;Height=550;RightToLeft=RightToLeft.Yes;RightToLeftLayout=true;Font=new Font("Segoe UI",11);
        var tools=new FlowLayoutPanel{Dock=DockStyle.Bottom,Height=65,FlowDirection=FlowDirection.RightToLeft};
        var copy=new Button{Text="نسخ الكود المحدد",AutoSize=true};var confirm=new Button{Text="تسجيل تأكيد يدوي للتفعيل",AutoSize=true};var export=new Button{Text="تصدير نسخة السجل",AutoSize=true};
        var import=new Button{Text="دمج نسخة من الجوال",AutoSize=true};var oldCode=new Button{Text="استيراد كود سابق",AutoSize=true};tools.Height=100;tools.Controls.Add(copy);tools.Controls.Add(confirm);tools.Controls.Add(export);tools.Controls.Add(import);tools.Controls.Add(oldCode);Controls.Add(list);Controls.Add(tools);
        Controls.Add(new Label{Dock=DockStyle.Top,Height=60,Text="صدور الكود لا يثبت تثبيته. التأكيد هنا يسجله المالك يدويًا بعد التحقق من العميل. ترخيص المدرسة يصلح لأجهزتها ذات الرمز نفسه."});
        copy.Click+=(_,_)=>Act(()=>Clipboard.SetText(Selected().Code));
        confirm.Click+=(_,_)=>Act(()=>{var record=Selected();if(MessageBox.Show(this,"هل أكد العميل حفظ التفعيل على الجهاز المسجل؟","تأكيد يدوي",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;registry.ConfirmManually(record.LicenseId);RefreshRecords();});
        export.Click+=(_,_)=>Act(()=>{using var save=new SaveFileDialog{Filter="Activation registry (*.json)|*.json",FileName="Owner-Activation-Registry.json"};if(save.ShowDialog(this)==DialogResult.OK)File.WriteAllText(save.FileName,JsonSerializer.Serialize(registry.Read(),new JsonSerializerOptions{WriteIndented=true}),new UTF8Encoding(false));});
        import.Click+=(_,_)=>Act(()=>{using var open=new OpenFileDialog{Filter="Activation registry (*.json)|*.json"};if(open.ShowDialog(this)!=DialogResult.OK)return;if(new FileInfo(open.FileName).Length>64*1024*1024)throw new InvalidDataException("ملف السجل أكبر من الحد الآمن.");var entries=JsonSerializer.Deserialize<List<IssuedGrant420>>(File.ReadAllText(open.FileName))??throw new InvalidDataException("نسخة السجل فارغة.");using var key=IssuerCore.OpenKey();registry.Merge(key,entries);RefreshRecords();});
        oldCode.Click+=(_,_)=>Act(()=>{using var dialog=new Form{Text="استيراد كود تفعيل سابق",Width=650,Height=300};var text=new TextBox{Multiline=true,MaxLength=16384,Dock=DockStyle.Fill};var ok=new Button{Text="التحقق وإضافة إلى السجل",Dock=DockStyle.Bottom,DialogResult=DialogResult.OK};dialog.Controls.Add(text);dialog.Controls.Add(ok);if(dialog.ShowDialog(this)!=DialogResult.OK)return;using var key=IssuerCore.OpenKey();registry.Merge(key,[OwnerPortable420.RecordFromCode(key,text.Text)]);RefreshRecords();});
        RefreshRecords();
    }
    private IssuedGrant420 Selected()=>list.SelectedIndex>=0?records[list.SelectedIndex]:throw new InvalidOperationException("اختر سجلًا أولاً.");
    private void RefreshRecords(){records=registry.Read().Reverse().ToArray();list.Items.Clear();foreach(var r in records)list.Items.Add($"{r.SchoolName} | {r.SchoolId} | جهاز الطلب: {r.DeviceCode} | {(r.ConfirmedAt is null?"صدر الكود — لم يؤكد الجهاز":"تأكيد يدوي مسجل")} | {r.IssuedAt}");}
    private void Act(Action action){try{action();}catch(Exception e){MessageBox.Show(this,e.Message,"تعذر إكمال العملية");}}
    internal static void ExportKey(Form owner)
    {
        using var dialog=new Form{Text="حماية مفتاح المالك المنقول للجوال",Width=560,Height=260,RightToLeft=RightToLeft.Yes,RightToLeftLayout=true,StartPosition=FormStartPosition.CenterParent};
        var password=new TextBox{UseSystemPasswordChar=true,Dock=DockStyle.Top,PlaceholderText="كلمة مرور جديدة من 12 حرفاً على الأقل"};var repeat=new TextBox{UseSystemPasswordChar=true,Dock=DockStyle.Top,PlaceholderText="تأكيد كلمة المرور"};
        var ok=new Button{Text="تشفير وحفظ",Dock=DockStyle.Bottom,DialogResult=DialogResult.OK};
        dialog.Controls.Add(repeat);dialog.Controls.Add(password);dialog.Controls.Add(new Label{Dock=DockStyle.Top,Height=70,Text="هذا الملف يتيح إصدار الأكواد دون إنترنت. احفظه للمالك فقط، وانقل كلمة المرور منفصلة عنه. لا ترسله للمدارس."});dialog.Controls.Add(ok);dialog.AcceptButton=ok;
        if(dialog.ShowDialog(owner)!=DialogResult.OK)return;
        if(password.Text!=repeat.Text)throw new InvalidOperationException("كلمتا المرور غير متطابقتين.");
        using var key=IssuerCore.OpenKey();var encrypted=OwnerPortable420.EncryptKey(key,password.Text);password.Clear();repeat.Clear();
        using var save=new SaveFileDialog{Filter="Encrypted owner key (*.schoolowner)|*.schoolowner",FileName="SchoolOwner-Encrypted.schoolowner"};
        if(save.ShowDialog(owner)==DialogResult.OK)File.WriteAllText(save.FileName,encrypted,new UTF8Encoding(false));
    }
    internal static void ImportKey(Form owner)
    {
        using var open=new OpenFileDialog{Filter="Encrypted owner key (*.schoolowner)|*.schoolowner"};if(open.ShowDialog(owner)!=DialogResult.OK)return;
        if(new FileInfo(open.FileName).Length>20000)throw new InvalidDataException("ملف المفتاح أكبر من الحد الآمن.");
        using var dialog=new Form{Text="كلمة مرور مفتاح المالك المشفر",Width=520,Height=180,StartPosition=FormStartPosition.CenterParent};var password=new TextBox{UseSystemPasswordChar=true,Dock=DockStyle.Top};var ok=new Button{Text="التحقق والاستيراد",Dock=DockStyle.Bottom,DialogResult=DialogResult.OK};dialog.Controls.Add(password);dialog.Controls.Add(ok);dialog.AcceptButton=ok;
        if(dialog.ShowDialog(owner)!=DialogResult.OK)return;
        try{IssuerCore.ImportEncryptedKey(File.ReadAllText(open.FileName),password.Text);}finally{password.Clear();}
    }
}
