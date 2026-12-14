BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[AppRole] (
    [RoleId] INT NOT NULL IDENTITY(1,1),
    [RoleName] NVARCHAR(50) NOT NULL,
    [RoleCreatedAt] DATETIME2 NOT NULL CONSTRAINT [AppRole_RoleCreatedAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [AppRole_pkey] PRIMARY KEY CLUSTERED ([RoleId]),
    CONSTRAINT [AppRole_RoleName_key] UNIQUE NONCLUSTERED ([RoleName])
);

-- CreateTable
CREATE TABLE [dbo].[AppRoleAccess] (
    [RoleId] INT NOT NULL,
    [MenuKey] NVARCHAR(50) NOT NULL,
    [CanEdit] BIT NOT NULL CONSTRAINT [AppRoleAccess_CanEdit_df] DEFAULT 0,
    CONSTRAINT [AppRoleAccess_pkey] PRIMARY KEY CLUSTERED ([RoleId],[MenuKey])
);

-- CreateTable
CREATE TABLE [dbo].[AppUser] (
    [UserId] INT NOT NULL IDENTITY(1,1),
    [UserName] NVARCHAR(50) NOT NULL,
    [UserFullName] NVARCHAR(100) NOT NULL,
    [UserEmail] NVARCHAR(100),
    [UserPasswordHash] NVARCHAR(100) NOT NULL,
    [UserIsActive] BIT NOT NULL CONSTRAINT [AppUser_UserIsActive_df] DEFAULT 1,
    [UserLastLoginAt] DATETIME2,
    [UserCreatedAt] DATETIME2 NOT NULL CONSTRAINT [AppUser_UserCreatedAt_df] DEFAULT CURRENT_TIMESTAMP,
    [UserUpdatedAt] DATETIME2 NOT NULL,
    [RoleId] INT NOT NULL,
    CONSTRAINT [AppUser_pkey] PRIMARY KEY CLUSTERED ([UserId]),
    CONSTRAINT [AppUser_UserName_key] UNIQUE NONCLUSTERED ([UserName])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [AppUser_RoleId_idx] ON [dbo].[AppUser]([RoleId]);

-- AddForeignKey
ALTER TABLE [dbo].[AppRoleAccess] ADD CONSTRAINT [AppRoleAccess_RoleId_fkey] FOREIGN KEY ([RoleId]) REFERENCES [dbo].[AppRole]([RoleId]) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[AppUser] ADD CONSTRAINT [AppUser_RoleId_fkey] FOREIGN KEY ([RoleId]) REFERENCES [dbo].[AppRole]([RoleId]) ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
