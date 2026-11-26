/* E04: compara o layout de struct SaveData no alvo com o do GBA (0x29D0 bytes). */
#include "global.h"
#include "main.h"
#include "save.h"
#include <stdio.h>
#include <stddef.h>
int main(void)
{
    printf("sizeof(SaveData)=0x%zx (GBA=0x29D0)\n", sizeof(struct SaveData));
    printf("offsetof main=0x%zx (GBA 0x34) scriptCtx=0x%zx (GBA 0x228) "
           "courtRecord=0x%zx (GBA 0x268) backupAnimations=0x%zx (GBA 0x2650)\n",
           offsetof(struct SaveData, main), offsetof(struct SaveData, scriptCtx),
           offsetof(struct SaveData, courtRecord), offsetof(struct SaveData, backupAnimations));
    return 0;
}
