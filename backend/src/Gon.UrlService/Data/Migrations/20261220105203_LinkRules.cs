using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Gon.UrlService.Data.Migrations
{
    /// <inheritdoc />
    public partial class LinkRules : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "MaxClicks",
                schema: "url",
                table: "links",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string[]>(
                name: "Tags",
                schema: "url",
                table: "links",
                type: "text[]",
                nullable: false,
                defaultValueSql: "'{}'::text[]");

            migrationBuilder.AddColumn<int>(
                name: "Uses",
                schema: "url",
                table: "links",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "targets",
                schema: "url",
                table: "links",
                type: "jsonb",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_links_Tags",
                schema: "url",
                table: "links",
                column: "Tags")
                .Annotation("Npgsql:IndexMethod", "gin");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_links_Tags",
                schema: "url",
                table: "links");

            migrationBuilder.DropColumn(
                name: "MaxClicks",
                schema: "url",
                table: "links");

            migrationBuilder.DropColumn(
                name: "Tags",
                schema: "url",
                table: "links");

            migrationBuilder.DropColumn(
                name: "Uses",
                schema: "url",
                table: "links");

            migrationBuilder.DropColumn(
                name: "targets",
                schema: "url",
                table: "links");
        }
    }
}
