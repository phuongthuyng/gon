using Gon.ServiceDefaults;

namespace Gon.Tests.Unit;

public class RedisConfigTests
{
    [Theory]
    [InlineData("rediss://default:AbC%2Fx@eu1-fine-cat-123.upstash.io:6379", "eu1-fine-cat-123.upstash.io:6379,password=AbC/x,ssl=true,abortConnect=false")]
    [InlineData("redis://localhost:6379", "localhost:6379,abortConnect=false")]
    [InlineData("localhost:6379,password=x", "localhost:6379,password=x,abortConnect=false")]
    [InlineData("localhost,abortConnect=true", "localhost,abortConnect=true")]
    public void Normalizes_urls_and_connection_strings(string input, string expected) => Assert.Equal(expected, RedisConfig.Normalize(input));
}
