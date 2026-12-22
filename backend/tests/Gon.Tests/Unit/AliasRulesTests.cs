extern alias UrlSvc;
using AliasRules = UrlSvc::Gon.UrlService.Domain.AliasRules;
using CodeGenerator = UrlSvc::Gon.UrlService.Domain.CodeGenerator;

namespace Gon.Tests.Unit;

public class AliasRulesTests
{
    [Theory]
    [InlineData("tet-2027")]
    [InlineData("abc")]
    [InlineData("khuyen-mai-thang-12")]
    [InlineData("a1b2c3")]
    public void Accepts_valid_aliases(string alias) => Assert.Null(AliasRules.Validate(alias));

    [Theory]
    [InlineData("ab")]                 // too short
    [InlineData("-abc")]               // leading dash
    [InlineData("abc-")]               // trailing dash
    [InlineData("a--b")]               // double dash
    [InlineData("khuyến-mãi")]         // diacritics
    [InlineData("has space")]
    [InlineData("UPPER")]              // must be normalised first
    [InlineData("login")]              // reserved
    [InlineData("dashboard")]
    [InlineData("api")]
    public void Rejects_invalid_aliases(string alias) => Assert.NotNull(AliasRules.Validate(alias));

    [Fact]
    public void Rejects_aliases_longer_than_limit() => Assert.NotNull(AliasRules.Validate(new string('a', AliasRules.MaxLength + 1)));

    [Fact]
    public void Normalize_trims_and_lowercases() => Assert.Equal("my-link", AliasRules.Normalize("  My-Link "));

    [Fact]
    public void Generated_codes_use_base62_and_are_unique()
    {
        var codes = Enumerable.Range(0, 10_000).Select(_ => CodeGenerator.Next()).ToList();
        Assert.All(codes, c =>
        {
            Assert.Equal(CodeGenerator.DefaultLength, c.Length);
            Assert.All(c, ch => Assert.Contains(ch, CodeGenerator.Alphabet));
        });
        Assert.Equal(codes.Count, codes.Distinct().Count());
    }
}
