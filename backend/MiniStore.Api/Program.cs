using MiniStore.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Configuration is layered (later sources win):
//   appsettings.json -> appsettings.{ASPNETCORE_ENVIRONMENT}.json -> environment variables
// Environment variables use "__" for nesting, e.g. App__Version=1.2.3 sets App:Version.

builder.Services.AddControllers();
builder.Services.AddHealthChecks();

// Singletons: the catalog and the orders live in memory for the lifetime of the process.
builder.Services.AddSingleton<IProductService, ProductService>();
builder.Services.AddSingleton<IOrderService, OrderService>();

var swaggerEnabled = builder.Configuration.GetValue<bool>("Features:Swagger");
if (swaggerEnabled)
{
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen();
}

var app = builder.Build();

if (swaggerEnabled)
{
    app.UseSwagger();
    app.UseSwaggerUI(); // http://localhost:5080/swagger
}
//add comment for CI 
// Serve the Angular files from wwwroot (they are copied there by Docker / publish steps).
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapControllers();
app.MapHealthChecks("/health");

// Angular routes (/cart, /confirmation ...) do not exist on the server.
// Return index.html for them so a browser refresh still works.
// "nonfile" skips URLs with a file extension (images, .js, .css) so missing files stay 404.
// The regex excludes paths starting with "api/" so a wrong API URL gives a real 404.
app.MapFallbackToFile("{*path:nonfile:regex(^(?!api/).*$)}", "index.html");

app.Run();
