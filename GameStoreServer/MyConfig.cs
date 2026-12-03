using Microsoft.Extensions.Configuration;

namespace GameStoreServer;

/// <summary>
/// Provides cached fallback connection string for EF Core design-time tooling.
/// Runtime services resolve configuration via ASP.NET Core DI (IConfiguration).
/// </summary>
public static class MyConfig
{
    private static readonly Lazy<string> CachedConnectionString = new(ReadConnectionString);

    public static string ConnStr => CachedConnectionString.Value;

    public static string ReadConnectionString()
    {
        var basePath = File.Exists(Path.Combine(Directory.GetCurrentDirectory(), "appsettings.json"))
            ? Directory.GetCurrentDirectory()
            : AppContext.BaseDirectory;

        var config = new ConfigurationBuilder()
            .SetBasePath(basePath)
            .AddJsonFile("appsettings.json", optional: false)
            .AddEnvironmentVariables()
            .Build();

        return config["Connection"]
            ?? throw new InvalidOperationException("Database 'Connection' string is missing from appsettings.json.");
    }
}
