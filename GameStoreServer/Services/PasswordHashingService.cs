using System.Security.Cryptography;

namespace GameStoreServer.Services;

public interface IPasswordHashingService
{
    string Hash(string password);
    bool Verify(string password, string storedHash);
}

/// <summary>
/// PBKDF2-SHA256 password hashing with 100,000 iterations for new hashes
/// and backward-compatible verification for legacy salt:hash entries.
/// </summary>
public sealed class PasswordHashingService : IPasswordHashingService
{
    private const int DefaultIterations = 100_000;
    private const int SaltSize = 16;
    private const int HashSize = 32;

    public string Hash(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, DefaultIterations, HashAlgorithmName.SHA256, HashSize);
        return $"pbkdf2${DefaultIterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }

    public bool Verify(string password, string storedHash)
    {
        if (string.IsNullOrWhiteSpace(password) || string.IsNullOrWhiteSpace(storedHash))
        {
            return false;
        }

        // Format v2: pbkdf2$<iterations>$<base64Salt>$<base64Hash>
        if (storedHash.StartsWith("pbkdf2$", StringComparison.Ordinal))
        {
            var parts = storedHash.Split('$');
            if (parts.Length != 4 || !int.TryParse(parts[1], out var iterations) || iterations < 10_000)
            {
                return false;
            }
            return VerifyPbkdf2(password, parts[2], parts[3], iterations);
        }

        // Legacy format: <base64Salt>:<base64Hash> (10,000 iterations)
        var legacy = storedHash.Split(':');
        if (legacy.Length != 2)
        {
            return false;
        }
        return VerifyPbkdf2(password, legacy[0], legacy[1], 10_000);
    }

    private static bool VerifyPbkdf2(string password, string saltB64, string hashB64, int iterations)
    {
        try
        {
            var salt = Convert.FromBase64String(saltB64);
            var expected = Convert.FromBase64String(hashB64);
            var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations, HashAlgorithmName.SHA256, expected.Length);
            return CryptographicOperations.FixedTimeEquals(actual, expected);
        }
        catch
        {
            return false;
        }
    }
}
