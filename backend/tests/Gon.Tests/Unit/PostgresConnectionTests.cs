using Gon.ServiceDefaults;
using Npgsql;

namespace Gon.Tests.Unit;

public class PostgresConnectionTests
{
    [Fact]
    public void Keyword_strings_are_left_alone()
    {
        const string cs = "Host=localhost;Database=gon;Username=gon;Password=x";
        Assert.Equal(cs, PostgresConnection.Normalize(cs));
    }

    [Fact]
    public void Neon_style_url_is_converted()
    {
        var cs = PostgresConnection.Normalize(
            "postgresql://gon_owner:p%40ss@ep-cool-1.ap-southeast-1.aws.neon.tech/gondb?sslmode=require&channel_binding=require");
        var b = new NpgsqlConnectionStringBuilder(cs);
        Assert.Equal("ep-cool-1.ap-southeast-1.aws.neon.tech", b.Host);
        Assert.Equal(5432, b.Port);
        Assert.Equal("gondb", b.Database);
        Assert.Equal("gon_owner", b.Username);
        Assert.Equal("p@ss", b.Password);
        Assert.Equal(SslMode.Require, b.SslMode);
        Assert.Equal(ChannelBinding.Require, b.ChannelBinding);
    }

    [Fact]
    public void Url_with_port_and_postgres_scheme()
    {
        var b = new NpgsqlConnectionStringBuilder(PostgresConnection.Normalize("postgres://u:p@db.example.com:6543/app"));
        Assert.Equal(6543, b.Port);
        Assert.Equal("app", b.Database);
    }
}
