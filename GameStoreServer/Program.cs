using System.Text.Json.Serialization;
using GameStoreServer.Infrastructure;
using GameStoreServer.Models;
using GameStoreServer.Services;
using Microsoft.EntityFrameworkCore;

namespace GameStoreServer;

public class Program
{
    public static async Task Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        var connectionString = builder.Configuration["Connection"]
            ?? builder.Configuration.GetConnectionString("Default")
            ?? MyConfig.ConnStr;

        builder.Services.AddResponseCompression(options =>
        {
            options.EnableForHttps = true;
        });

        builder.Services.AddDbContextPool<GamestoreContext>(options =>
        {
            options.UseNpgsql(connectionString);
            options.UseSnakeCaseNamingConvention();
        });

        builder.Services.AddHttpContextAccessor();
        builder.Services.AddProblemDetails();
        builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

        builder.Services.AddSingleton<IPasswordHashingService, PasswordHashingService>();
        builder.Services.AddSingleton<IGameAssetStorageService, GameAssetStorageService>();
        builder.Services.AddSingleton<DatabaseSchemaInitializer>();

        builder.Services.AddScoped<IUserContextService, UserContextService>();
        builder.Services.AddScoped<ICatalogService, CatalogService>();
        builder.Services.AddScoped<IGameImageService, GameImageService>();
        builder.Services.AddScoped<IAuthService, AuthService>();
        builder.Services.AddScoped<IOrderWalletService, OrderWalletService>();

        builder.Services.AddCors(options =>
        {
            options.AddDefaultPolicy(policy =>
            {
                policy.AllowAnyOrigin()
                      .AllowAnyMethod()
                      .AllowAnyHeader()
                      .WithExposedHeaders("X-Total-Count");
            });
        });

        builder.Services.AddControllers()
            .AddJsonOptions(options =>
            {
                options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
            });

        builder.Services.AddOpenApi();

        var app = builder.Build();

        await app.Services.GetRequiredService<DatabaseSchemaInitializer>().InitializeAsync();

        app.UseExceptionHandler();

        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
        }

        app.UseResponseCompression();

        app.Use(async (context, next) =>
        {
            context.Response.Headers["X-Content-Type-Options"] = "nosniff";
            context.Response.Headers["X-Frame-Options"] = "SAMEORIGIN";
            context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
            context.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
            await next();
        });

        app.UseDefaultFiles();
        app.UseStaticFiles(new StaticFileOptions
        {
            OnPrepareResponse = ctx =>
            {
                var path = ctx.Context.Request.Path.Value ?? "";
                // Image assets already carry ?v=... cache-busting query strings and can be cached safely
                if (path.StartsWith("/assets/", StringComparison.OrdinalIgnoreCase))
                {
                    ctx.Context.Response.Headers.CacheControl = "public, max-age=86400";
                }
                else
                {
                    ctx.Context.Response.Headers.CacheControl = "no-cache";
                }
            }
        });

        app.UseCors();
        app.UseAuthorization();
        app.MapControllers();

        await app.RunAsync();
    }
}
