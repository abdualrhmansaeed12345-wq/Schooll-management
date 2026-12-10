using Microsoft.Maui.Controls.Hosting;
using Microsoft.Maui.Hosting;

namespace SchoolManagement.Mobile;

public static class MauiProgram
{
    public static MauiApp CreateMauiApp()
    {
        var builder = MauiApp.CreateBuilder();
        builder.UseMauiApp<App>();
        builder.ConfigureMauiHandlers(handlers => handlers.AddHandler<SchoolWebView, SchoolWebViewHandler>());
        return builder.Build();
    }
}
