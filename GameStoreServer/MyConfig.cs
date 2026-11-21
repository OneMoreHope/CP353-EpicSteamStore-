using Microsoft.Extensions.Configuration;

namespace GameStoreServer;

public static class MyConfig
{
    public static string ConnStr => ReadConnectionString();

    public static string ReadConnectionString()
    {
        var config = new ConfigurationBuilder()
            .AddJsonFile("appsettings.json")
            .Build();
        return config["Connection"]!;
    }
}

