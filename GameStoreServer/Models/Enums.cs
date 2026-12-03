namespace GameStoreServer.Models;

public enum OrderStatus
{
    Active = 1,
    Refunded = 2
}

public static class UserRoles
{
    public const string Customer = "customer";
    public const string Publisher = "publisher";

    public static bool IsValid(string? role) =>
        string.Equals(role, Customer, StringComparison.OrdinalIgnoreCase) ||
        string.Equals(role, Publisher, StringComparison.OrdinalIgnoreCase);

    public static string Normalize(string? role) =>
        string.Equals(role?.Trim(), Publisher, StringComparison.OrdinalIgnoreCase)
            ? Publisher
            : Customer;
}
