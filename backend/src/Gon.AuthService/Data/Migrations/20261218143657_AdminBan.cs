using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Gon.AuthService.Data.Migrations
{
    /// <inheritdoc />
    public partial class AdminBan : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "BanReason",
                schema: "auth",
                table: "AspNetUsers",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "BannedAt",
                schema: "auth",
                table: "AspNetUsers",
                type: "timestamp with time zone",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BanReason",
                schema: "auth",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "BannedAt",
                schema: "auth",
                table: "AspNetUsers");
        }
    }
}
