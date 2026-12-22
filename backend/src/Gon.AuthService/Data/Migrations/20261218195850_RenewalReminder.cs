using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Gon.AuthService.Data.Migrations
{
    /// <inheritdoc />
    public partial class RenewalReminder : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "RenewalRemindedFor",
                schema: "auth",
                table: "AspNetUsers",
                type: "timestamp with time zone",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "RenewalRemindedFor",
                schema: "auth",
                table: "AspNetUsers");
        }
    }
}
