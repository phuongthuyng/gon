using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Gon.UrlService.Data.Migrations
{
    /// <inheritdoc />
    public partial class ClickStreamId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "StreamId",
                schema: "url",
                table: "click_events",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_click_events_StreamId",
                schema: "url",
                table: "click_events",
                column: "StreamId",
                unique: true,
                filter: "\"StreamId\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_click_events_StreamId",
                schema: "url",
                table: "click_events");

            migrationBuilder.DropColumn(
                name: "StreamId",
                schema: "url",
                table: "click_events");
        }
    }
}
