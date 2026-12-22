using System.Security.Cryptography;

namespace Gon.UrlService.Domain;

/// <summary>Cryptographically random Base62 short codes (62^7 ≈ 3.5 trillion combinations).</summary>
public static class CodeGenerator
{
    public const string Alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    public const int DefaultLength = 7;

    public static string Next(int length = DefaultLength) => RandomNumberGenerator.GetString(Alphabet, length);
}
